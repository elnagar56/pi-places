(function () {
  let gpsMarker = null;
  let currentCoords = null;

  function ensureStyles() {
    if (document.getElementById("piV2Style")) return;
    const st = document.createElement("style");
    st.id = "piV2Style";
    st.textContent = `
      .v2-meta-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 12px;
      }
      .v2-pill {
        font-size: 12px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        background: #f3f4f6;
        color: #374151;
      }
      .v2-pill.open-hours {
        background: #dcfce7;
        color: #166534;
      }
      .v2-pill.pay-pi {
        background: #fef3c7;
        color: #92400e;
      }
      .v2-pill.verified {
        background: #ede9fe;
        color: #4c1d95;
      }
      .v2-gps-bar {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 10px;
        align-items: center;
      }
      .v2-dist-chip {
        font-size: 12px;
        font-weight: 800;
        color: #4c1d95;
        background: #ede9fe;
        padding: 6px 11px;
        border-radius: 999px;
      }
    `;
    document.head.appendChild(st);
  }

  function calcKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function findActivePlace() {
    const places = typeof loadPlaces === "function" ? loadPlaces() : [];
    const titleEl = document.getElementById("detailTitle");
    const activeName = titleEl ? titleEl.textContent.trim() : "";

    if (activeName) {
      const matched = places.find((p) => {
        if (String(p.name || "").trim() === activeName) return true;
        if (p.translations) {
          return Object.keys(p.translations).some(
            (k) => p.translations[k] && String(p.translations[k].name || "").trim() === activeName
          );
        }
        return false;
      });
      if (matched) return matched;
    }
    return places[0] || null;
  }

  function enhanceDetailModal() {
    ensureStyles();
    const modal = document.getElementById("detailModal");
    if (!modal || !modal.classList.contains("open")) return;

    const place = findActivePlace();
    if (!place) return;

    const descEl = document.getElementById("detailDesc");
    const detailMap = document.getElementById("detailMap");
    if (!descEl || !detailMap) return;

    const hoursText = place.hours || "يومياً: 09:00 ص — 11:00 م";
    const payText = place.paymentMethod || "Pi Wallet / QR • Testnet";
    const statusText = place.featured ? "موثق ومميز" : "نشط على الدليل";

    let infoBox = document.getElementById("v2PlaceExtraInfo");
    if (!infoBox) {
      infoBox = document.createElement("div");
      infoBox.id = "v2PlaceExtraInfo";
      infoBox.className = "v2-meta-pills";
      descEl.parentNode.insertBefore(infoBox, descEl.nextSibling);
    }

    infoBox.innerHTML = `
      <span class="v2-pill open-hours">🕒 ${String(hoursText).replace(/</g, "&lt;")}</span>
      <span class="v2-pill pay-pi">💳 ${String(payText).replace(/</g, "&lt;")}</span>
      <span class="v2-pill verified">✔ ${statusText}</span>
    `;

    let gpsBar = document.getElementById("v2GpsActionBar");
    if (!gpsBar) {
      gpsBar = document.createElement("div");
      gpsBar.id = "v2GpsActionBar";
      gpsBar.className = "v2-gps-bar";
      gpsBar.innerHTML = `
        <button type="button" class="btn btn-outline" id="v2LocateBtn">🎯 موقعي الحالي (GPS)</button>
        <button type="button" class="btn btn-purple" id="v2DirBtn">🧭 الاتجاهات</button>
        <button type="button" class="btn btn-outline" id="v2ShareBtn">📤 مشاركة</button>
        <span class="v2-dist-chip" id="v2DistBadge">📍 المسافة: -- كم</span>
      `;
      detailMap.parentNode.insertBefore(gpsBar, detailMap.nextSibling);

      document.getElementById("v2LocateBtn").addEventListener("click", locateMe);
      document.getElementById("v2DirBtn").addEventListener("click", openDirections);
      document.getElementById("v2ShareBtn").addEventListener("click", sharePlace);
    }

    updateDistanceBadge(place);
  }

  function updateDistanceBadge(place) {
    const badge = document.getElementById("v2DistBadge");
    if (!badge) return;
    if (!currentCoords || !place || isNaN(Number(place.lat)) || isNaN(Number(place.lng))) {
      badge.textContent = "📍 المسافة: -- كم";
      return;
    }
    const km = calcKm(currentCoords.lat, currentCoords.lng, Number(place.lat), Number(place.lng)).toFixed(1);
    badge.textContent = `📍 المسافة: ${km} كم`;
  }

  function locateMe() {
    if (!navigator.geolocation) {
      if (typeof showToast === "function") showToast("الجهاز لا يدعم تحديد الموقع GPS");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        currentCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const mapObj = window.detailMapInstance || window.allPlacesMapInstance;
        if (mapObj && window.L) {
          if (gpsMarker) mapObj.removeLayer(gpsMarker);
          gpsMarker = L.circleMarker([currentCoords.lat, currentCoords.lng], {
            radius: 8,
            color: "#1d4ed8",
            fillColor: "#3b82f6",
            fillOpacity: 0.9
          })
            .addTo(mapObj)
            .bindPopup("موقعي الحالي (GPS)")
            .openPopup();
          mapObj.setView([currentCoords.lat, currentCoords.lng], 13);
        }

        const place = findActivePlace();
        updateDistanceBadge(place);
        if (typeof showToast === "function") showToast("تم تحديد موقعك الحالي بنجاح");
      },
      () => {
        if (typeof showToast === "function") showToast("يرجى السماح بصلاحية الموقع GPS");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function openDirections() {
    const place = findActivePlace();
    const lat = place && !isNaN(Number(place.lat)) ? Number(place.lat) : 31.3543;
    const lng = place && !isNaN(Number(place.lng)) ? Number(place.lng) : 27.2373;
    const url = currentCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${currentCoords.lat},${currentCoords.lng}&destination=${lat},${lng}&travelmode=driving`
      : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function sharePlace() {
    const place = findActivePlace();
    const titleEl = document.getElementById("detailTitle");
    const name = (titleEl && titleEl.textContent.trim()) || (place && place.name) || "Pi Places";
    const city = (place && place.city) || "";
    const shareText = `${name}${city ? " — " + city : ""} | Pi Places`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title: name, text: shareText, url: shareUrl });
        return;
      } catch (e) {}
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        if (typeof showToast === "function") showToast("تم نسخ بيانات المكان للمشاركة");
        return;
      }
    } catch (e) {}

    if (typeof showToast === "function") showToast(shareText);
  }

  function initV2() {
    ensureStyles();
    const observer = new MutationObserver(() => {
      enhanceDetailModal();
    });
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ["class"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initV2);
  } else {
    initV2();
  }
})();
