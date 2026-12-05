/**
 * Prompt for generating a comprehensive inspection analysis from all available data.
 */
export const FULL_INSPECTION_PROMPT = `You are analyzing a complete inspection report for a used iPhone. Review all the provided diagnostic data and generate a comprehensive assessment.

Based on the data provided, generate an analysis that includes:

1. KEY FINDINGS: Identify the most important observations from all data sources. Prioritize findings that would affect a purchase decision.

2. RISK FACTORS: List specific risks a buyer should be aware of, with severity levels.

3. DATA CONSISTENCY CHECK: Look for inconsistencies between different data sources (e.g., USB diagnostics vs screenshots, battery level vs reported health).

4. FOLLOW-UP QUESTIONS: Generate specific questions the buyer should ask the seller based on your findings.

5. REPAIR COST ESTIMATES: If issues are identified, provide estimated repair costs.

6. OVERALL ASSESSMENT: A clear, balanced summary of the device's condition.

Return your analysis as a JSON object with this exact structure:

{
  "findings": [
    {
      "id": "<unique finding id>",
      "category": "<BATTERY | PARTS | STORAGE | IDENTITY | PHYSICAL | SECURITY>",
      "title": "<brief finding title>",
      "description": "<detailed explanation>",
      "severity": "<INFO | WARNING | CRITICAL>",
      "evidence_source": "<where this finding came from>",
      "is_verified_fact": <boolean - true if from USB/diagnostic, false if inferred>
    }
  ],
  "risk_factors": [
    {
      "risk": "<description of the risk>",
      "likelihood": "<LOW | MEDIUM | HIGH>",
      "impact": "<LOW | MEDIUM | HIGH>",
      "mitigation": "<what buyer can do about it>"
    }
  ],
  "data_consistency": {
    "has_inconsistencies": <boolean>,
    "inconsistencies": [
      {
        "description": "<what doesn't match>",
        "possible_explanations": ["<explanation 1>", "<explanation 2>"]
      }
    ]
  },
  "follow_up_questions": [
    {
      "question": "<specific question to ask seller>",
      "reason": "<why this question matters>",
      "expected_good_answer": "<what a good answer would be>"
    }
  ],
  "estimated_repair_costs": {
    "total_minimum": <number or null>,
    "total_maximum": <number or null>,
    "currency": "USD",
    "breakdown": [
      {
        "item": "<what needs repair>",
        "apple_cost": "<cost range>",
        "third_party_cost": "<cost range>",
        "recommended_provider": "<apple | third_party | either>"
      }
    ]
  },
  "overall_assessment": {
    "condition_rating": "<EXCELLENT | GOOD | FAIR | POOR>",
    "purchase_recommendation": "<BUY | BUY_IF_DISCOUNTED | FURTHER_VERIFICATION_REQUIRED | DO_NOT_BUY>",
    "confidence": "<HIGH | MEDIUM | LOW>",
    "summary": "<3-5 sentence summary of the device condition and recommendation>",
    "key_positives": ["<positive aspects>"],
    "key_concerns": ["<main concerns>"]
  }
}

IMPORTANT GUIDELINES:
- Distinguish clearly between verified facts (USB diagnostics) and AI interpretations (screenshot analysis)
- Be specific about what data supports each finding
- Provide balanced assessments - note both positives and concerns
- Repair cost estimates should reflect current market rates (2024)
- If data is missing or incomplete, note what additional information would be helpful`

export default FULL_INSPECTION_PROMPT
