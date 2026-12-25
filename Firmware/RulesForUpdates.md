### 1. Move over // and /* */ markers to new firmware at same or similar spots.
### 2. Mark version at top with //.
### 3. Follow file naming scheme FW_(version).js.
### 4. Add version to manifest.
### 5. Do not hard code in anything, leave firmware untouched other than // and /* */.
### 6. Overseer Edition firmware goes in Firmware/Overseer/FW_(version).js and is added to FW_VERSIONS_OVERSEER in the manifest.
### 7. If a replaced region is one item of a comma list (let a = ..., b = ...), name its markers Begin_(name)_Decl / End_(name)_Decl and put the End marker before the comma. Insert markers for new functions must sit between full statements.
