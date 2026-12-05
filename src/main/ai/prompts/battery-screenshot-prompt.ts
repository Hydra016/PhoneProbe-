/**
 * Prompt for analyzing iOS Battery Health screenshots.
 * Instructs the AI to extract structured data from the Battery Health screen.
 */
export const BATTERY_SCREENSHOT_PROMPT = `Analyze this screenshot of an iPhone's Battery Health screen and extract the following information.

Look for:
1. Maximum Capacity percentage (e.g., "87%")
2. Peak Performance Capability status (e.g., "Your battery is currently supporting normal peak performance" or any degradation messages)
3. Cycle Count (if visible, available on iOS 17.4+)
4. Any battery health messages or warnings (e.g., "Service", "Important Battery Message")
5. Battery optimization settings status

Return your analysis as a JSON object with this exact structure:

{
  "extracted_data": {
    "maximum_capacity_percent": <number or null if not visible>,
    "cycle_count": <number or null if not visible>,
    "peak_performance_status": "<string description of status or null>",
    "health_message": "<any warning or service message, or null>",
    "optimized_charging_enabled": <boolean or null if not visible>
  },
  "confidence": "<HIGH | MEDIUM | LOW>",
  "confidence_notes": "<explanation if confidence is not HIGH>",
  "warnings": [
    "<any concerning findings about the battery>"
  ],
  "raw_text_observed": "<key text values you observed in the screenshot>"
}

Important:
- Only extract values you can clearly read in the screenshot
- Set values to null if they are not visible or unclear
- Note if the screenshot appears to be from a different iOS version or screen
- Flag if the screenshot appears manipulated or cropped in a suspicious way`

export default BATTERY_SCREENSHOT_PROMPT
