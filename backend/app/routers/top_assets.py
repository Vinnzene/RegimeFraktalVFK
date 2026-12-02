"""Top Assets: daftar pair yang diidentifikasi berkala dan hasil lengkap per pair."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.services import top_assets
from app.services.ai_detector import DetectorUnavailable

router = APIRouter(prefix="/api/v1/top-assets", tags=["top-assets"])


@router.get("")
def listing() -> dict:
    try:
        return top_assets.listing()
    except DetectorUnavailable as exc:
        raise HTTPException(status_code=503, detail=f"Detektor belum tersedia: {exc}") from exc


@router.get("/{symbol}")
def read(symbol: str) -> dict:
    if symbol.upper() not in top_assets._BY_SYMBOL:
        raise HTTPException(status_code=404, detail="Aset tidak ada di daftar Top Assets.")
    out = top_assets.result(symbol)
    if out is None:
        raise HTTPException(status_code=404, detail="Aset ini masih dihitung. Coba lagi beberapa menit lagi.")
    return out
