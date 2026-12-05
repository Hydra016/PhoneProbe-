/**
 * Prompt for analyzing iOS Parts & Service History screenshots.
 * Instructs the AI to extract component status information from the Settings screen.
 */
export const PARTS_SCREENSHOT_PROMPT = `Analyze this screenshot of an iPhone's Parts and Service History screen and extract information about each component listed.

For each component visible in the screenshot, identify:
1. The component name (e.g., "Battery", "Display", "Face ID", "Rear Camera", etc.)
2. The status shown (e.g., "Genuine Apple Part", "Unknown Part", "Previously Used Genuine Apple Part", etc.)
3. Any warning messages or additional notes

Return your analysis as a JSON object with this exact structure:

{
  "components": [
    {
      "name": "<component name>",
      "status": "<one of: genuine | genuine_replacement | previously_used_genuine | unknown | repair_incomplete | potential_inconsistency | not_verified>",
      "original_status_text": "<exact text shown in screenshot>",
      "has_warning": <boolean>,
      "warning_text": "<warning message if present, or null>"
    }
  ],
  "device_info": {
    "ios_version_visible": "<iOS version if shown, or null>",
    "device_model_visible": "<device model if shown, or null>"
  },
  "overall_assessment": {
    "all_genuine": <boolean - true if all parts are genuine Apple parts>,
    "has_replaced_parts": <boolean - true if any parts have been replaced>,
    "has_unknown_parts": <boolean - true if any parts are unknown/third-party>,
    "has_warnings": <boolean - true if any warnings are present>
  },
  "confidence": "<HIGH | MEDIUM | LOW>",
  "confidence_notes": "<explanation if confidence is not HIGH>",
  "concerns": [
    "<any concerning findings about parts or repair history>"
  ],
  "raw_text_observed": "<key text values you observed in the screenshot>"
}

Status mapping guide:
- "Genuine Apple Part" or similar → genuine
- "Genuine Apple Replacement Part" → genuine_replacement  
- "Previously Used Genuine Apple Part" → previously_used_genuine
- "Unknown Part" or unverified → unknown
- Any "Repair Incomplete" message → repair_incomplete
- "Unable to Verify" with warnings → potential_inconsistency

Important:
- Only extract components you can clearly see in the screenshot
- Note if the screenshot appears to be cropped or might not show all components
- Flag any signs of manipulation or inconsistencies in the screenshot`

export default PARTS_SCREENSHOT_PROMPT
