(function () {
    "use strict";

    const getLocationBtn = document.getElementById("getLocationBtn");
    const watchBtn = document.getElementById("watchBtn");
    const watchBtnLabel = document.getElementById("watchBtnLabel");
    const statusBanner = document.getElementById("statusBanner");
    const statusText = document.getElementById("result");
    const locationPanel = document.getElementById("locationPanel");
    const latitudeEl = document.getElementById("latitude");
    const longitudeEl = document.getElementById("longitude");
    const accuracyEl = document.getElementById("accuracy");
    const altitudeEl = document.getElementById("altitude");
    const extraMetaEl = document.getElementById("extraMeta");
    const timestampEl = document.getElementById("timestamp");
    const copyBtn = document.getElementById("copyBtn");
    const copyBtnLabel = document.getElementById("copyBtnLabel");
    const mapLink = document.getElementById("mapLink");
    const clearBtn = document.getElementById("clearBtn");

    const GEO_OPTIONS = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
    };

    let watchId = null;
    let lastCoords = null;
    let copyResetTimer = null;

    function setStatus(message, state = "idle", isLive = false) {
        statusBanner.className = "status-banner";
        if (state !== "idle") {
            statusBanner.classList.add(`is-${state}`);
        }
        if (isLive) {
            statusBanner.classList.add("is-live");
        }
        statusText.textContent = message;
    }

    function setLoadingState(loading) {
        getLocationBtn.disabled = loading;
    }

    function formatCoord(value) {
        return Number(value).toFixed(6);
    }

    function formatMeters(value) {
        if (value === null || typeof value === "undefined") {
            return "Unavailable";
        }
        return `±${Math.round(value)} m`;
    }

    function formatSpeed(speed) {
        if (speed === null || typeof speed === "undefined") {
            return null;
        }
        const kmh = (speed * 3.6).toFixed(1);
        return `Speed: ${kmh} km/h`;
    }

    function handleSuccess(position, isLive = false) {
        const { latitude, longitude, accuracy, altitude, speed } = position.coords;

        lastCoords = { latitude, longitude };
        latitudeEl.textContent = formatCoord(latitude);
        longitudeEl.textContent = formatCoord(longitude);
        accuracyEl.textContent = formatMeters(accuracy);
        altitudeEl.textContent =
            altitude !== null && typeof altitude !== "undefined"
                ? `${Math.round(altitude)} m`
                : "Unavailable";

        const speedText = formatSpeed(speed);
        extraMetaEl.textContent = speedText ? speedText : "High accuracy mode enabled";
        timestampEl.textContent = `Updated: ${new Date(position.timestamp).toLocaleTimeString()}`;

        const mapUrl = `https://www.google.com/maps?q=${encodeURIComponent(
            `${latitude},${longitude}`
        )}`;
        mapLink.href = mapUrl;

        locationPanel.hidden = false;
        setLoadingState(false);

        if (isLive) {
            setStatus("Tracking location live…", "success", true);
        } else {
            setStatus("Location retrieved successfully.", "success");
        }
    }

    function handleError(error) {
        setLoadingState(false);

        let message = "An unknown error occurred while retrieving your location.";

        if (error.code === error.PERMISSION_DENIED) {
            message =
                "Location permission denied. Please allow location access in your browser settings and try again.";
            stopWatching(false);
        } else if (error.code === error.POSITION_UNAVAILABLE) {
            message =
                "Location information is currently unavailable. Check your GPS or network connection.";
        } else if (error.code === error.TIMEOUT) {
            message = "Location request timed out. Please try again.";
        }

        setStatus(message, "error");
    }

    function ensureGeolocationSupport() {
        if (!("geolocation" in navigator)) {
            setStatus("Geolocation is not supported by this browser.", "error");
            getLocationBtn.disabled = true;
            watchBtn.disabled = true;
            return false;
        }
        return true;
    }

    function getLocation() {
        if (!ensureGeolocationSupport()) {
            return;
        }

        setLoadingState(true);
        setStatus("Getting your location…", "loading");

        navigator.geolocation.getCurrentPosition(
            (position) => handleSuccess(position, false),
            handleError,
            GEO_OPTIONS
        );
    }

    function startWatching() {
        if (!ensureGeolocationSupport()) {
            return;
        }

        setStatus("Starting live location tracking…", "loading");
        watchBtn.classList.add("is-tracking");
        watchBtn.setAttribute("aria-pressed", "true");
        watchBtnLabel.textContent = "Stop Tracking";

        watchId = navigator.geolocation.watchPosition(
            (position) => handleSuccess(position, true),
            handleError,
            GEO_OPTIONS
        );
    }

    function stopWatching(updateMessage = true) {
        if (watchId !== null) {
            navigator.geolocation.clearWatch(watchId);
            watchId = null;
        }

        watchBtn.classList.remove("is-tracking");
        watchBtn.setAttribute("aria-pressed", "false");
        watchBtnLabel.textContent = "Track Live";

        if (updateMessage) {
            setStatus("Live tracking stopped.", "idle");
        }
    }

    function toggleWatch() {
        if (watchId === null) {
            startWatching();
        } else {
            stopWatching(true);
        }
    }

    async function copyCoordinates() {
        if (!lastCoords) {
            return;
        }

        const text = `${formatCoord(lastCoords.latitude)}, ${formatCoord(lastCoords.longitude)}`;
        let copied = false;

        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                copied = true;
            } catch {
                copied = false;
            }
        }

        if (!copied) {
            const tempInput = document.createElement("textarea");
            tempInput.value = text;
            tempInput.setAttribute("readonly", "");
            tempInput.style.position = "fixed";
            tempInput.style.opacity = "0";
            document.body.appendChild(tempInput);
            tempInput.select();
            try {
                copied = document.execCommand("copy");
            } catch {
                copied = false;
            }
            document.body.removeChild(tempInput);
        }

        if (copied) {
            copyBtnLabel.textContent = "Copied!";
            clearTimeout(copyResetTimer);
            copyResetTimer = setTimeout(() => {
                copyBtnLabel.textContent = "Copy Coords";
            }, 1800);
        } else {
            setStatus("Could not copy automatically. Please copy the coordinates manually.", "warning");
        }
    }

    function clearLocation() {
        stopWatching(false);
        lastCoords = null;
        locationPanel.hidden = true;
        latitudeEl.textContent = "—";
        longitudeEl.textContent = "—";
        accuracyEl.textContent = "—";
        altitudeEl.textContent = "—";
        timestampEl.textContent = "";
        extraMetaEl.textContent = "";
        mapLink.href = "#";
        copyBtnLabel.textContent = "Copy Coords";
        setStatus("Click the button to get your location.", "idle");
    }

    // Warn when opened over an insecure origin (except localhost/127.0.0.1)
    function checkSecureContext() {
        const isLocalFile = window.location.protocol === "file:";
        if (!window.isSecureContext && !isLocalFile) {
            setStatus(
                "Geolocation requires a secure connection (HTTPS or localhost) in most browsers.",
                "warning"
            );
        }
    }

    getLocationBtn.addEventListener("click", getLocation);
    watchBtn.addEventListener("click", toggleWatch);
    copyBtn.addEventListener("click", copyCoordinates);
    clearBtn.addEventListener("click", clearLocation);
    window.addEventListener("beforeunload", () => stopWatching(false));

    if (ensureGeolocationSupport()) {
        checkSecureContext();
    }
})();
