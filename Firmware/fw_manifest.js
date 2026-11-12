// Detect base path - defaults to empty string for standalone use,
// or uses CFW_BUILDER_BASE_PATH if embedded in another app (e.g., pip-terminal)
const _FW_BASE_PATH = (typeof window !== 'undefined' && window.CFW_BUILDER_BASE_PATH) ? window.CFW_BUILDER_BASE_PATH + 'Firmware/' : 'Firmware/';

const FW_VERSIONS = {
    "1.29": {
        name: "FW Version 1.29",
        file: "FW_1.29.js",
        espversion: "2v25.359"
    },
    "1.31": {
        name: "FW Version 1.31",
        file: "FW_1.31.js",
        espversion: "2v25.376"
    },
    "1.32": {
        name: "FW Version 1.32",
        file: "FW_1.32.js",
        espversion: "2v25.376"
    },
    "1.33": {
        name: "FW Version 1.33",
        file: "FW_1.33.js",
        espversion: "2v29.400"
    },
	"1.35": {
        name: "FW Version 1.35",
        file: "FW_1.35.js",
        espversion: "2v29.402"
    }
};