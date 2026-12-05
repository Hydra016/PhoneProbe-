/**
 * Prompt for analyzing physical device photos.
 * Instructs the AI to identify physical damage, wear, and signs of repair or refurbishment.
 */
export const PHYSICAL_CONDITION_PROMPT = `Analyze this photo of an iPhone and identify any physical condition issues.

Examine the image for:

1. SCREEN ISSUES:
   - Scratches (minor, moderate, deep)
   - Cracks or chips
   - Screen separation from frame
   - Display discoloration or dead pixels
   - Screen protector condition

2. BODY/HOUSING ISSUES:
   - Dents or bends
   - Scratches or scuffs
   - Paint/coating wear
   - Corner damage
   - Frame gaps or misalignment
   - Signs of case replacement

3. WATER DAMAGE INDICATORS:
   - Corrosion around ports or buttons
   - Discoloration under screen
   - Water line marks
   - Visible liquid damage indicators (LCI)

4. PORT/BUTTON CONDITION:
   - Lightning/USB-C port debris or damage
   - Button wear or stickiness
   - SIM tray condition
   - Speaker grille debris

5. REPAIR/REFURBISHMENT SIGNS:
   - Mismatched screws
   - Non-original adhesive visible
   - Pry marks around edges
   - Different color tints between components
   - Aftermarket parts indicators

Return your analysis as a JSON object with this exact structure:

{
  "identified_issues": [
    {
      "category": "<SCREEN | BODY | WATER_DAMAGE | PORTS_BUTTONS | REPAIR_SIGNS>",
      "issue": "<brief description>",
      "severity": "<MINOR | MODERATE | SEVERE>",
      "location": "<where on device>",
      "repair_recommended": <boolean>,
      "estimated_repair_cost": {
        "apple": "<cost range or 'N/A'>",
        "third_party": "<cost range or 'N/A'>"
      }
    }
  ],
  "overall_condition": "<EXCELLENT | GOOD | FAIR | POOR>",
  "condition_summary": "<2-3 sentence summary of physical condition>",
  "photo_quality": {
    "adequate_for_assessment": <boolean>,
    "issues": ["<any issues with photo quality affecting assessment>"]
  },
  "signs_of_refurbishment": {
    "detected": <boolean>,
    "indicators": ["<list of refurbishment indicators if detected>"]
  },
  "confidence": "<HIGH | MEDIUM | LOW>",
  "confidence_notes": "<explanation if confidence is not HIGH>",
  "recommendations": [
    "<specific recommendations for the buyer>"
  ]
}

Important:
- Be specific about the location and severity of each issue
- Distinguish between cosmetic issues and functional concerns
- Note if the photo angle or quality limits your assessment
- If the device appears to be in a case, note what you can and cannot assess
- Flag any signs that suggest undisclosed repairs or refurbishment`

export default PHYSICAL_CONDITION_PROMPT
