"""Top Assets: grid terikat jam, pemakaian ulang cache, dan bentuk respons."""

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

import app.services.top_assets as ta
from app.main import app

client = TestClient(app)


def _frame(n: int, seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    close = 100 * np.exp(np.cumsum(rng.normal(0, 0.01, n)))
    # Mulai tepat pada jam UTC bulat agar posisi grid mudah diperiksa.
    start = 1_700_000_000 // 3600 * 3600
    return pd.DataFrame({"time": np.arange(n) * 3600 + start, "open": close, "high": close,
                         "low": close, "close": close, "volume": np.ones(n)})


@pytest.fixture()
def isolated(monkeypatch, tmp_path):
    monkeypatch.setattr(ta, "STORE_DIR", tmp_path)
    monkeypatch.setattr(ta, "_summaries", {})
    monkeypatch.setattr(ta, "_errors", {})
    monkeypatch.setattr(ta, "_loaded", True)
    try:
        ta.ai_detector.meta(ta.TIMEFRAME)
    except ta.ai_detector.DetectorUnavailable:
        pytest.skip("artefak detektor tidak tersedia di lingkungan ini")
    return tmp_path


def test_grid_terikat_jam_bukan_bar_terakhir():
    df = _frame(700)
    times = df["time"].to_numpy(np.int64)
    a = ta._grid(times, len(df) - 1, 500, 4)
    b = ta._grid(times[:-1], len(df) - 2, 500, 4)
    assert len(a) and all((times[a + 1] // 3600) % 4 == 0)
    # Menambah satu bar tidak menggeser titik yang sudah ada.
    assert set(times[b + 1]) <= set(times[a + 1])


def test_titik_lama_dipakai_ulang_dari_cache(isolated):
    df = _frame(640)
    first = ta.compute("ETHUSDT", df.iloc[:-8].reset_index(drop=True))
    again = ta.compute("ETHUSDT", df)
    assert first["new_points"] == len(first["series"])
    assert again["new_points"] == 2  # 8 bar baru pada stride 4 jam
    old = {p["time"]: p for p in first["series"]}
    for p in again["series"]:
        if p["time"] in old:
            assert p == old[p["time"]]
    assert again["experimental"] is True
    assert abs(sum(again["current_probabilities"].values()) - 1) < 0.01


def test_daftar_berurut_keyakinan_dan_rincian(isolated, monkeypatch):
    monkeypatch.setattr(ta.asset_analysis, "_fetch_binance", lambda symbol, tf, bars: _frame(620, seed=len(symbol)))
    for symbol in ("BTCUSDT", "ETHUSDT", "DOGEUSDT"):
        assert ta.refresh_one(symbol, force=True)["status"] == "done"

    body = client.get("/api/v1/top-assets").json()
    done = [i for i in body["items"] if i["status"] == "done"]
    assert [i["confidence"] for i in done] == sorted((i["confidence"] for i in done), reverse=True)
    assert {i["symbol"] for i in done} == {"BTCUSDT", "ETHUSDT", "DOGEUSDT"}
    assert all(i["status"] == "pending" for i in body["items"][len(done):])
    assert len(body["items"]) == len(ta.ASSETS)
    row = next(i for i in done if i["symbol"] == "BTCUSDT")
    assert row["experimental"] is False and row["since"] <= row["point_time"] and row["recent"]

    detail = client.get("/api/v1/top-assets/ethusdt")
    assert detail.status_code == 200
    assert detail.json()["symbol"] == "ETHUSDT" and detail.json()["top_asset"] is True
    assert len(detail.json()["candles"]["close"]) == 620
    assert client.get("/api/v1/top-assets/XRPUSDT").status_code == 404  # belum dihitung
    assert client.get("/api/v1/top-assets/NOPEUSDT").status_code == 404  # di luar daftar


def test_dilewati_bila_belum_ada_bar_baru(isolated, monkeypatch):
    calls = []

    def fetch(symbol, tf, bars):
        calls.append(symbol)
        return _frame(620)

    monkeypatch.setattr(ta.asset_analysis, "_fetch_binance", fetch)
    ta.refresh_one("BTCUSDT", force=True)
    last = ta._summaries["BTCUSDT"]["last_time"]
    # Bar berikutnya belum tutup: tidak mengambil data sama sekali.
    monkeypatch.setattr(ta.time, "time", lambda: last + 2 * 3600 - 1)
    assert ta.refresh_one("BTCUSDT") is None and calls == ["BTCUSDT"]
    # Sudah waktunya, tetapi bursa belum memberi bar baru: data diambil, perhitungan dilewati.
    monkeypatch.setattr(ta.time, "time", lambda: last + 2 * 3600 + 5)
    assert ta.refresh_one("BTCUSDT") is None and calls == ["BTCUSDT", "BTCUSDT"]
