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

// Overseer Edition firmware. Same structure and patch markers as the standard MK V firmware,
// but the device needs its own builds. Files live in Firmware/Overseer/.
const FW_VERSIONS_OVERSEER = {
    "2.03": {
        name: "FW Version 2.03 (Overseer)",
        file: "Overseer/FW_2.03.js",
        espversion: "2v29.402"
    },
	"2.04": {
        name: "FW Version 2.04 (Overseer)",
        file: "Overseer/FW_2.04.js",
        espversion: "2v29.402"
    }
};

// The Overseer Edition reports the same USB name as a standard MK V, so the edition is read from
// the VARIANT file: "blueprint" on a standard MK V, "overseer" on the Overseer Edition (lowercase, matched
// case-insensitively). It is checked in flash storage first, then on the SD card.
// No VARIANT file (older units) means a standard MK V.
const FW_VARIANTS = {
    STANDARD: { name: "Pip-Boy MK V", versions: FW_VERSIONS },
    BLUEPRINT: { name: "Pip-Boy MK V", versions: FW_VERSIONS },
    OVERSEER: { name: "Overseer Edition", versions: FW_VERSIONS_OVERSEER }
};

// Espruino command that prints the edition as VARIANT:<NAME>, used by the builder and the camera installer.
const FW_VARIANT_QUERY = '\x10(function(){var v=require("Storage").read("VARIANT");if(!v)try{v=require("fs").readFile("VARIANT");}catch(e){}print("VARIANT:"+(""+(v||"STANDARD")).trim().toUpperCase());})();\n';

// Largest firmware the builder will produce, whatever the device reports.
const FW_MAX_SIZE = 131072; // 128 KB
// Espruino command that prints FLASHFREE:<bytes>, the flash storage a new firmware can use: free space, deleted-file
// space (reclaimed when Storage compacts) and the current .bootcde and VERSION files, which an install replaces.
// Overseer Edition keeps more on flash than a standard MK V, so this is measured rather than assumed.
const FW_FLASH_FREE_QUERY = '\x10(function(){var s=require("Storage"),t=s.getStats(),b=s.read(".bootcde"),v=s.read("VERSION");print("FLASHFREE:"+(t.freeBytes+t.trashBytes+(b?b.length:0)+(v?v.length:0)));})();\n';
