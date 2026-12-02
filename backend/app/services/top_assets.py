"""Top Assets: identifikasi berkala untuk daftar pair tetap, siap dibuka tanpa menunggu.

Hasil tiap aset berbentuk sama dengan hasil Analisis Aset (`asset_analysis._run`), sehingga
halaman rincian yang sama dapat menampilkannya. Titik identifikasi di-cache per waktu tutup
jendela: setelah perhitungan awal, tiap penyegaran hanya menghitung titik yang baru.
"""

from __future__ import annotations

import json
import os
import threading
import time
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd

from app.core.config import PROCESSED_DIR, get_config
from app.services import ai_detector, asset_analysis
from app.services.hurst_dfa import dfa_alpha, hurst_rs

TIMEFRAME = "1h"
TF_SECONDS = 3600
BARS = 2000
# Jeda antar-pemeriksaan; perhitungan hanya terjadi bila ada bar 1H baru yang tutup.
REFRESH_SECONDS = 600
# Beri waktu pemanasan model BTC/USDT lebih dulu saat server baru menyala.
START_DELAY_SECONDS = 45
# Titik terakhir yang dikirim ke tabel sebagai pita mini (42 titik x 4 jam = 7 hari).
RECENT_POINTS = 42
STORE_DIR = PROCESSED_DIR / "top_assets"

# Pair Binance yang ikut uji walk-forward multi-aset (ml/src/run_multi_asset_walk_forward.py).
ASSETS: List[Dict[str, str]] = [
    {"symbol": "BTCUSDT", "label": "BTC/USDT", "name": "Bitcoin"},
    {"symbol": "ETHUSDT", "label": "ETH/USDT", "name": "Ethereum"},
    {"symbol": "BNBUSDT", "label": "BNB/USDT", "name": "BNB"},
    {"symbol": "SOLUSDT", "label": "SOL/USDT", "name": "Solana"},
    {"symbol": "XRPUSDT", "label": "XRP/USDT", "name": "XRP"},
    {"symbol": "ADAUSDT", "label": "ADA/USDT", "name": "Cardano"},
    {"symbol": "DOGEUSDT", "label": "DOGE/USDT", "name": "Dogecoin"},
    {"symbol": "TAOUSDT", "label": "TAO/USDT", "name": "Bittensor"},
    {"symbol": "PAXGUSDT", "label": "PAXG/USDT", "name": "PAX Gold (emas)"},
]
_BY_SYMBOL = {a["symbol"]: a for a in ASSETS}

_state_lock = threading.Lock()
_summaries: Dict[str, Dict[str, Any]] = {}
_errors: Dict[str, str] = {}
_thread: Optional[threading.Thread] = None
_stop = threading.Event()
_loaded = False


def _grid(times: np.ndarray, n_returns: int, L: int, stride: int) -> np.ndarray:
    """Posisi return yang jendelanya tutup pada kelipatan `stride` jam UTC.

    Grid terikat pada jam, bukan pada bar terakhir, supaya titik yang sudah dihitung
    tetap sah saat bar baru masuk dan dapat dipakai ulang dari cache.
    """
    pos = np.arange(L - 1, n_returns)
    end_time = times[pos + 1]
    return pos[(end_time // TF_SECONDS) % stride == 0]


def _cache_path(symbol: str):
    return STORE_DIR / f"{symbol}_{TIMEFRAME}.npz"


def _result_path(symbol: str):
    return STORE_DIR / f"{symbol}_{TIMEFRAME}.json"


def compute(symbol: str, df: pd.DataFrame) -> Dict[str, Any]:
    """Identifikasi `symbol` pada `df`; hanya titik yang belum ada di cache yang dihitung."""
    m = ai_detector.meta(TIMEFRAME)
    fp = ai_detector._fingerprint(m)
    L, stride = int(m["window"]), ai_detector.stride_for(TIMEFRAME)
    close = df["close"].to_numpy(float)
    times = df["time"].to_numpy(np.int64)
    r = np.diff(np.log(close))
    pos = _grid(times, len(r), L, stride)
    if len(pos) == 0:
        raise asset_analysis.AnalysisError(f"Riwayat {symbol} belum cukup untuk satu jendela identifikasi.")
    end_time = times[pos + 1]

    cached: Dict[int, int] = {}
    c_proba = np.empty((0, 3))
    c_classic = np.empty((0, 2))
    path = _cache_path(symbol)
    if path.exists():
        with np.load(path) as z:
            if str(z["fingerprint"]) == fp:
                cached = {int(t): i for i, t in enumerate(z["time"])}
                c_proba, c_classic = z["proba"], z["classic"]

    proba = np.zeros((len(pos), 3))
    classic = np.zeros((len(pos), 2))
    todo: List[int] = []
    for i, t in enumerate(end_time):
        j = cached.get(int(t))
        if j is None:
            todo.append(i)
        else:
            proba[i], classic[i] = c_proba[j], c_classic[j]

    if todo:
        new_pos = pos[todo]
        # Satu proses saja: perhitungan ini berjalan di latar belakang dan tidak boleh merebut CPU layanan utama.
        feats = ai_detector._featurize(r, new_pos, m, jobs=1)
        with ai_detector._lock:  # model Keras dipakai bersama penjadwal sistem
            proba[todo] = ai_detector.predict_proba(feats["feat"], feats["ps"], m)
        classic[todo] = [(hurst_rs(r[t - L + 1: t + 1]), dfa_alpha(r[t - L + 1: t + 1])) for t in new_pos]
        STORE_DIR.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp.npz")
        np.savez_compressed(tmp, time=end_time, proba=proba, classic=classic, fingerprint=fp)
        os.replace(tmp, path)

    classes = list(m["classes"])
    series = []
    for i, t in enumerate(pos):
        p = proba[i]
        point = {
            "time": int(times[t + 1]),
            "close": float(close[t + 1]),
            "regime": classes[int(p.argmax())],
            "confidence": round(float(p.max()), 4),
            "hurst": round(float(classic[i][0]), 4),
            "dfa_alpha": round(float(classic[i][1]), 4),
        }
        point.update({f"p_{c}": round(float(p[j]), 4) for j, c in enumerate(classes)})
        series.append(point)

    from app.routers.analysis import random_band  # noqa: PLC0415

    now = int(time.time())
    return {
        "id": symbol,
        "status": "done",
        "top_asset": True,
        "source": "binance",
        "symbol": symbol,
        "timeframe": TIMEFRAME,
        "bars_requested": BARS,
        "created_at": now,
        "updated_at": now,
        "new_points": len(todo),
        "n_bars": int(len(df)),
        "n_returns": int(len(df) - 1),
        "first_time": int(times[0]),
        "last_time": int(times[-1]),
        "detector": {**ai_detector.describe(TIMEFRAME), "validated_on": "BTC/USDT 1H dan 4H"},
        "experimental": symbol != "BTCUSDT",
        "random_band": random_band(L),
        "candles": df[["time", "open", "high", "low", "close", "volume"]].to_dict(orient="list"),
        "series": series,
        "classes": classes,
        **asset_analysis._summary(series, ai_detector.ABSTAIN_TAU),
    }


def summarize(result: Dict[str, Any]) -> Dict[str, Any]:
    """Baris tabel Top Assets dari satu hasil lengkap."""
    series = result["series"]
    last = series[-1]
    tau = ai_detector.ABSTAIN_TAU
    close = result["candles"]["close"]
    day = 24 * 3600 // TF_SECONDS  # jumlah bar dalam 24 jam
    since = last["time"]
    for p in reversed(series):
        if p["regime"] != last["regime"]:
            break
        since = p["time"]
    info = _BY_SYMBOL.get(result["symbol"], {})
    return {
        "symbol": result["symbol"],
        "label": info.get("label", result["symbol"]),
        "name": info.get("name", ""),
        "status": "done",
        "price": float(close[-1]),
        "change_24h": float(close[-1] / close[-1 - day] - 1) if len(close) > day else None,
        "regime": last["regime"],
        "confidence": last["confidence"],
        "low_confidence": last["confidence"] < tau,
        "point_time": last["time"],
        "since": since,
        "recent": [
            "uncertain_lowconf" if p["confidence"] < tau else p["regime"] for p in series[-RECENT_POINTS:]
        ],
        "last_time": result["last_time"],
        "updated_at": result.get("updated_at"),
        "experimental": bool(result.get("experimental")),
    }


def _load_from_disk() -> None:
    """Isi tabel dari hasil tersimpan agar langsung tersedia setelah server dinyalakan ulang."""
    global _loaded
    if _loaded:
        return
    _loaded = True
    for a in ASSETS:
        path = _result_path(a["symbol"])
        if not path.exists():
            continue
        try:
            summary = summarize(json.loads(path.read_text(encoding="utf-8")))
        except (ValueError, KeyError, IndexError):
            continue
        with _state_lock:
            _summaries.setdefault(a["symbol"], summary)


def refresh_one(symbol: str, force: bool = False) -> Optional[Dict[str, Any]]:
    """Segarkan satu aset. Tanpa `force`, dilewati bila belum ada bar 1H baru yang tutup."""
    with _state_lock:
        prev = _summaries.get(symbol)
    # Bar yang dibuka pada `last_time` tutup pada +1 jam; bar berikutnya baru tutup pada +2 jam.
    if not force and prev and time.time() < prev["last_time"] + 2 * TF_SECONDS:
        return None
    df = asset_analysis._fetch_binance(symbol, TIMEFRAME, BARS)
    if not force and prev and int(df["time"].iloc[-1]) == prev["last_time"]:
        return None
    result = compute(symbol, df)
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    path = _result_path(symbol)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(result), encoding="utf-8")
    os.replace(tmp, path)
    summary = summarize(result)
    with _state_lock:
        _summaries[symbol] = summary
        _errors.pop(symbol, None)
    return summary


def refresh_all() -> None:
    for a in ASSETS:
        if _stop.is_set():
            return
        try:
            refresh_one(a["symbol"])
        except Exception as exc:  # noqa: BLE001 - satu aset gagal tidak menghentikan aset lain
            with _state_lock:
                _errors[a["symbol"]] = str(exc)[:200]


def _loop() -> None:
    if _stop.wait(START_DELAY_SECONDS):
        return
    while not _stop.is_set():
        refresh_all()
        if _stop.wait(REFRESH_SECONDS):
            return


def start() -> Dict[str, Any]:
    """Nyalakan penyegaran berkala; nonaktif pada mode mock, tanpa auto_refresh, atau TOP_ASSETS=0."""
    global _thread
    cfg = get_config()
    if not cfg.source.auto_refresh or cfg.runtime.use_mock or os.environ.get("TOP_ASSETS", "1").strip() == "0":
        return {"running": False}
    if _thread and _thread.is_alive():
        return {"running": True}
    _stop.clear()
    _thread = threading.Thread(target=_loop, daemon=True, name="top-assets")
    _thread.start()
    return {"running": True}


def stop() -> None:
    _stop.set()


def listing() -> Dict[str, Any]:
    """Tabel Top Assets: aset selesai berurut keyakinan tertinggi, yang belum selesai di bawah."""
    _load_from_disk()
    with _state_lock:
        summaries, errors = dict(_summaries), dict(_errors)
    done = sorted(summaries.values(), key=lambda s: s["confidence"], reverse=True)
    pending = [
        {**a, "status": "failed" if a["symbol"] in errors else "pending", "error": errors.get(a["symbol"])}
        for a in ASSETS
        if a["symbol"] not in summaries
    ]
    return {
        "timeframe": TIMEFRAME,
        "bars": BARS,
        "stride_bars": ai_detector.stride_for(TIMEFRAME),
        "abstain_tau": ai_detector.ABSTAIN_TAU,
        "running": bool(_thread and _thread.is_alive()),
        "items": done + pending,
    }


def result(symbol: str) -> Optional[Dict[str, Any]]:
    """Hasil lengkap satu aset (candle + deret identifikasi), atau None bila belum dihitung."""
    symbol = (symbol or "").upper()
    if symbol not in _BY_SYMBOL:
        return None
    path = _result_path(symbol)
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))
