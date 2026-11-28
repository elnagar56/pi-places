(function () {
  let gpsMarker = null;
  let currentCoords = null;

  function ensureGpsStyles() {
    if (document.getElementById("piGpsStyle")) return;
    const st = document.createElement("style");
    st.id = "piGpsStyle";
    st.textContent = `
      .gps-bar {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 10px;
      }
      .gps-info-chip {
        font-size: 12px;
        font-weight: 700;
        color: #4c1d95;
        background: #ede9fe;
        padding: 6px 10px;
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

  function getActiveMapInstance() {
    if (window.detailMapInstance) return window.detailMapInstance;
    if (window.allPlacesMapInstance) return window.allPlacesMapInstance;
    return null;
  }

  function getTargetCoordinates() {
    const places = typeof loadPlaces === "function" ? loadPlaces() : [];
    const titleEl = document.getElementById("detailTitle");
    const activeName = titleEl ? titleEl.textContent.trim() : "";

    if (activeName) {
      const matched = places.find((p) => {
        const mainMatch = String(p.name || "").trim() === activeName;
        const trMatch =
          p.translations &&
          Object.keys(p.translations).some(
            (k) => p.translations[k] && String(p.translations[k].name || "").trim() === activeName
          );
        return mainMatch || trMatch;
      });
      if (matched && !isNaN(Number(matched.lat)) && !isNaN(Number(matched.lng))) {
        return { lat: Number(matched.lat), lng: Number(matched.lng), label: activeName };
      }
    }

    const first = places.find((p) => !isNaN(Number(p.lat)) && !isNaN(Number(p.lng)));
    if (first) {
      return { lat: Number(first.lat), lng: Number(first.lng), label: first.name || "Pi Place" };
    }
    return { lat: 31.3543, lng: 27.2373, label: "Matruh" };
  }

  function locateMeOnMap() {
    if (!navigator.geolocation) {
      if (typeof showToast === "function") showToast("المتصفح لا يدعم تحديد الموقع GPS");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        currentCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const mapObj = getActiveMapInstance();
        if (mapObj && window.L) {
          if (gpsMarker) {
            mapObj.removeLayer(gpsMarker);
          }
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

        const target = getTargetCoordinates();
        const distKm = calcKm(currentCoords.lat, currentCoords.lng, target.lat, target.lng).toFixed(1);
        const badge = document.getElementById("gpsDistanceBadge");
        if (badge) {
          badge.textContent = `📍 المسافة: ${distKm} كم`;
        }
        if (typeof showToast === "function") {
          showToast(`تم تحديد موقعك • المسافة: ${distKm} كم`);
        }
      },
      () => {
        if (typeof showToast === "function") showToast("يرجى السماح بصلاحية الموقع (GPS)");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function openDirectionsInMaps() {
    const target = getTargetCoordinates();
    const url = currentCoords
      ? `https://www.google.com/maps/dir/?api=1&origin=${currentCoords.lat},${currentCoords.lng}&destination=${target.lat},${target.lng}&travelmode=driving`
      : `https://www.google.com/maps/search/?api=1&query=${target.lat},${target.lng}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function injectGpsControls() {
    ensureGpsStyles();
    const detailMap = document.getElementById("detailMap");
    if (!detailMap || document.getElementById("gpsControlsBar")) return;

    const bar = document.createElement("div");
    bar.id = "gpsControlsBar";
    bar.className = "gps-bar";
    bar.innerHTML = `
      <button type="button" class="btn btn-outline" id="gpsLocateBtn">🎯 موقعي الحالي (GPS)</button>
      <button type="button" class="btn btn-purple" id="gpsDirectionsBtn">🧭 الاتجاهات في الخرائط</button>
      <span class="gps-info-chip" id="gpsDistanceBadge">📍 المسافة: -- كم</span>
    `;
    detailMap.parentNode.insertBefore(bar, detailMap.nextSibling);

    document.getElementById("gpsLocateBtn").addEventListener("click", locateMeOnMap);
    document.getElementById("gpsDirectionsBtn").addEventListener("click", openDirectionsInMaps);
  }

  function watchModals() {
    injectGpsControls();
    const observer = new MutationObserver(() => {
      const badge = document.getElementById("gpsDistanceBadge");
      if (badge && currentCoords) {
        const target = getTargetCoordinates();
        const distKm = calcKm(currentCoords.lat, currentCoords.lng, target.lat, target.lng).toFixed(1);
        badge.textContent = `📍 المسافة: ${distKm} كم`;
      }
    });
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", watchModals);
  } else {
    watchModals();
  }
})();
