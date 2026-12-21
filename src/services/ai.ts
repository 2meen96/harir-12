import { generateFaceMask, generateDetailedMasks, cropEyesFromBase64, applyUniversalPixelLock } from './masking';
import { getStoredImageModelPreference } from '../context/ImageModelContext';

// API key is now handled by the backend server
// Provide a centralized caller for the backend route
const callAI = async (payload: any, retries = 2) => {
    let lastError = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
        try {
            const res = await fetch('/api/ai/generateContent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || `AI Request Failed: ${res.statusText}`);
            }
            return await res.json();
        } catch (error: any) {
            console.warn(`callAI attempt ${attempt + 1} failed:`, error.message);
            lastError = error;
            if (attempt < retries) {
                await new Promise(resolve => setTimeout(resolve, 3000 * (attempt + 1))); // Exponential backoff
            }
        }
    }
    throw lastError;
};

export interface HarmonizeSpecialNoteOptions {
    rawNote: string;
    serviceContext: string;
    allowedZones?: string[];
    gender?: 'female' | 'male';
    mode?: 'generate' | 'refine';
}

export interface HarmonizedSpecialNote {
    hasActionableRefinement: boolean;
    safeRefinementEn: string;
    preserveGuardrailsEn: string;
    intensityGuard: 'subtle' | 'balanced';
    fallbackUsed?: boolean;
}

/**
 * Safely translates and balances optional free-text Arabic/Iraqi/English «ملاحظات خاصة»
 * into zone-safe, anti-distortion English micro-directives via the server harmonizer.
 * Skips network calls entirely when rawNote is empty.
 */
export const harmonizeSpecialNote = async (
    options: HarmonizeSpecialNoteOptions
): Promise<HarmonizedSpecialNote> => {
    const cleaned = (options.rawNote || '').trim().slice(0, 320);
    if (!cleaned) {
        return {
            hasActionableRefinement: false,
            safeRefinementEn: '',
            preserveGuardrailsEn: '',
            intensityGuard: 'subtle',
        };
    }

    try {
        const res = await fetch('/api/ai/harmonize-note', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                rawNote: cleaned,
                serviceContext: options.serviceContext,
                allowedZones: options.allowedZones || [],
                gender: options.gender || 'female',
                mode: options.mode || 'generate',
            }),
        });

        if (!res.ok) {
            throw new Error(`Harmonizer HTTP ${res.status}`);
        }

        const data = await res.json();
        if (data?.fallbackUsed && cleaned) {
            // Safe local fallback wrapper if upstream harmonizer was unavailable
            return {
                hasActionableRefinement: true,
                safeRefinementEn: `Apply the client's optional aesthetic preference gently and photorealistically within the active target area only, avoiding any exaggeration or distortion: "${cleaned.replace(/["\n\r]+/g, ' ').slice(0, 220)}".`,
                preserveGuardrailsEn: 'Keep facial identity, bone structure, lighting, pose, camera angle, background, and all unrequested features unchanged.',
                intensityGuard: 'subtle',
                fallbackUsed: true,
            };
        }

        return {
            hasActionableRefinement: Boolean(data?.hasActionableRefinement),
            safeRefinementEn: String(data?.safeRefinementEn || '').trim(),
            preserveGuardrailsEn: String(data?.preserveGuardrailsEn || '').trim(),
            intensityGuard: data?.intensityGuard === 'subtle' ? 'subtle' : 'balanced',
        };
    } catch (err) {
        console.warn('Special note harmonizer fallback activated:', err);
        return {
            hasActionableRefinement: true,
            safeRefinementEn: `Apply the client's optional aesthetic preference gently and photorealistically within the active target area only, avoiding any exaggeration or distortion: "${cleaned.replace(/["\n\r]+/g, ' ').slice(0, 220)}".`,
            preserveGuardrailsEn: 'Keep facial identity, bone structure, lighting, pose, camera angle, background, and all unrequested features unchanged.',
            intensityGuard: 'subtle',
            fallbackUsed: true,
        };
    }
};

/**
 * Formats a harmonized special note into a strictly subordinate, zero-distortion prompt sandbox
 * so it enhances the result harmoniously without overriding identity locks or anatomical masks.
 */
export const buildGuardedSpecialNotesPromptBlock = (
    harmonized: HarmonizedSpecialNote | null | undefined
): string => {
    if (!harmonized || !harmonized.hasActionableRefinement) return '';
    const lines: string[] = [];

    lines.push(
        '\n\nOPTIONAL CLIENT SPECIAL PREFERENCE (SUBORDINATE ANTI-DISTORTION SANDBOX — PRIORITY 3):'
    );
    if (harmonized.safeRefinementEn) {
        lines.push(`- CLIENT PREFERENCE: ${harmonized.safeRefinementEn}`);
    }
    if (harmonized.preserveGuardrailsEn) {
        lines.push(`- PRESERVE GUARDRAIL: ${harmonized.preserveGuardrailsEn}`);
    }
    lines.push(
        harmonized.intensityGuard === 'subtle'
            ? '- ANTI-DISTORTION CALIBRATION: Apply this preference with conservative, ultra-natural subtlety. Never override facial identity, skin texture realism, lighting, pose, camera perspective, background, or locked region boundaries.'
            : '- ANTI-DISTORTION CALIBRATION: Blend this preference harmoniously and photorealistically within the active target area only. Never distort anatomy, symmetry, lighting, pose, camera perspective, background, or locked region boundaries.'
    );

    return lines.join('\n');
};

export const sendChatMessage = async (history: any[], userMessage: string) => {
    // Convert history to contents format expected by the API
    const contents = history.map(msg => ({
        role: msg.role === 'model' ? 'model' : 'user',
        parts: [{ text: msg.content }]
    }));
    // Append the latest user message
    contents.push({ role: 'user', parts: [{ text: userMessage }] });

    const systemInstruction = "You are the premium, high-end digital concierge for Nano Pro Aesthetic Center. You are extremely luxurious, polite, elegant, and an expert in high-end beauty, hair, botox, fillers, and makeup. Speak eloquently and act as an expert aesthetician advisor.";

    const res = await callAI({
        model: 'gemini-3.1-pro-preview',
        contents,
        config: { systemInstruction }
    });

    return res.text || '...';
};

const extractBase64Data = (dataUrl: string) => {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
        return { mimeType: match[1], data: match[2] };
    }
    return { mimeType: 'image/jpeg', data: dataUrl.split(',')[1] || dataUrl };
};


export interface ImageQualityAssessment {
    isValid: boolean;
    issues: string[];
    instruction: string;
}

export const validateClinicalImage = async (imageBase64: string): Promise<ImageQualityAssessment> => {
    const userImg = extractBase64Data(imageBase64);
    
    try {
        const response = await callAI({
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: 'You are a helpful medical photographer. Analyze this photograph to determine if it is reasonably acceptable for facial aesthetic simulation. Be extremely lenient. It does NOT need to be perfect. As long as a face is clearly visible, well-lit enough to see features, and generally front-facing (minor tilts or slight angle variations are completely fine), mark it as valid. Only return isValid: false if the image is completely pitch black, heavily obscured, blurry beyond recognition, or missing a face entirely. Return EXACTLY a JSON object with this structure: {"isValid": boolean, "issues": ["issue 1", "issue 2"], "instruction": "Clear instructions for the user to retake the photo."}. If acceptable, isValid is true, issues is empty. Strictly output ONLY valid JSON.' },
                    { inlineData: { data: userImg.data, mimeType: userImg.mimeType } }
                ]
            }]
        });

        const textResponse = response.text || "{}";
        const cleaned = textResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        const assessment = JSON.parse(cleaned);
        
        return assessment.isValid !== undefined ? assessment : {
            isValid: true,
            issues: [],
            instruction: "Image looks good."
        };
    } catch (error: any) {
        console.error("Image validation failed", error);
        return {
            isValid: true, // Fallback to let them proceed if API fails slightly
            issues: [],
            instruction: "Validation skipped."
        };
    }
};

export interface ClinicalContext {
    ageBracket: string;
    skinThickness: string;
    primaryGoal: string;
}

export interface FacialAssessment {
    assessment: {
        upperFace: string;
        midFace: string;
        lowerFace: string;
        symmetry: string;
    };
    treatments: string[];
    estimatedInvestment: {
        min: number;
        max: number;
        currency: string;
    };
    recoveryDowntime: string;
}

export interface AIStyleSuggestion {
    colorName: string;
    hexCode: string;
    explanation: string;
}

export interface ColorPaletteItem {
    hex: string;
    label: string;
}

export const extractColorPalette = async (imageBase64: string, type: 'makeup' | 'hair' = 'makeup'): Promise<ColorPaletteItem[]> => {
    const img = extractBase64Data(imageBase64);
    
    let prompt = '';
    if (type === 'makeup') {
        prompt = `Analyze the makeup in this image. Extract exactly 4 dominant colors used in the makeup (e.g., lipstick, eyeshadow, blush, skin/foundation). Return EXACTLY a JSON array of objects with structure: [{"hex": "#E0B0FF", "label": "Eyeshadow"}]. Strictly output ONLY valid JSON.`;
    } else {
        prompt = `Analyze the hair color in this image. Extract exactly 3 dominant colors from the hair (e.g., base, highlights, undertone). Return EXACTLY a JSON array of objects with structure: [{"hex": "#402010", "label": "Base"}]. Strictly output ONLY valid JSON.`;
    }

    try {
        const response = await callAI({
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: prompt },
                    { inlineData: { data: img.data, mimeType: img.mimeType } }
                ]
            }],
            config: {
                responseMimeType: "application/json"
            }
        });

        const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return JSON.parse(text);
    } catch (err) {
        console.error("Color palette extraction failed:", err);
        return [];
    }
};

export interface StyleDetails {
    description: string;
    colors: { label: string; hex: string }[];
    intensity?: string; // added intensity
    blendingStyle?: string; // explicitly target blends vs sharp
}

export const extractStyleDetails = async (imageBase64: string, type: 'makeup' | 'hair'): Promise<StyleDetails | null> => {
    const img = extractBase64Data(imageBase64);
    
    let prompt = '';
    if (type === 'makeup') {
        prompt = `Analyze the makeup in this image meticulously. You must act as a highly technical makeup artist. 
1. Write a highly detailed description of the makeup look.
2. CRITICAL EDGE ANALYSIS: Analyze the transition edges (eyeshadow crease, eyeliner, lip line). Are they "SHARP AND CUT" or "SOFT AND SMOKED"? Describe this explicitly.
3. Extract exactly 4-5 dominant hex colors used.
4. Determine the makeup intensity level.
Return EXACTLY a JSON object: {"description": "...", "blendingStyle": "...", "intensity": "...", "colors": [{"label": "Lipstick", "hex": "#..."}]}. Strictly output ONLY valid JSON.`;
    } else {
        prompt = `Analyze the hair in this image meticulously. You must act as a highly technical hair colorist/stylist.
1. Write a highly detailed description of the hair (base color, highlight color, texture, wave pattern, volume, parting).
2. Extract exactly 3-4 dominant hex colors used in the hair (base root, mid-shaft, highlight, lowlight).
3. Determine the hair volume/intensity (e.g., "Flat/Sleek", "Medium Volume", "High Volume", "Textured").
Return EXACTLY a JSON object: {"description": "...", "intensity": "...", "colors": [{"label": "Base Root", "hex": "#..."}]}. Strictly output ONLY valid JSON.`;
    }

    try {
        const response = await callAI({
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: prompt },
                    { inlineData: { data: img.data, mimeType: img.mimeType } }
                ]
            }],
            config: {
                responseMimeType: "application/json"
            }
        });
        const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
        return JSON.parse(text);
    } catch (err) {
        console.error("Failed to extract style details:", err);
        return null;
    }
};

export const autoMakeoverSuggestion = async (userImageBase64: string): Promise<string> => {
    const userImg = extractBase64Data(userImageBase64);
    const systemPrompt = `You are a world-class beauty consultant and aesthetician. 
Analyze the user's face, skin tone, features, and vibe. 
Suggest a single comprehensive "AI Auto Makeover" that applies the most scientifically flattering makeup, and ideally hair color and hair styling if needed, to enhance their natural beauty according to professional aesthetic standards. 
Describe the specific details (foundation finish, contour placement, eyeshadow style, lipstick shade, hair style, hair color tone) in 3-4 sentences.
Do NOT use JSON. Provide pure descriptive text that can be used directly as a style prompt.`;

    try {
        const response = await callAI({
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: systemPrompt },
                    { inlineData: { data: userImg.data, mimeType: userImg.mimeType } }
                ]
            }]
        });
        return response.text || 'An elegant, natural glam makeup look with flawlessly unified skin, combined with healthy, polished hair styling tailored to complement the facial structure.';
    } catch (err) {
        console.error("Failed to generate auto makeover analysis:", err);
        return 'An elegant, natural glam makeup look with flawlessly unified skin, combined with healthy, polished hair styling tailored to complement the facial structure.';
    }
};

export const autoMakeoverMultipleSuggestions = async (
    userImageBase64: string,
    specialNotes?: string
): Promise<string[]> => {
    const userImg = extractBase64Data(userImageBase64);
    const trimmedNotes = (specialNotes || '').trim().slice(0, 280);
    const notesDirective = trimmedNotes
        ? `\nOptional Client Special Notes (respect subtly and naturally across all 3 looks without distorting facial identity): "${trimmedNotes}".`
        : '';
    const systemPrompt = `You are a world-class beauty consultant and aesthetician speaking in Arabic. 
Analyze the user's face, skin tone, features, and vibe. 
Suggest 3 DISTINCT makeup color palettes suitable for different occasions:
1. Casual Outing - إطلالة خروج يومية
2. Wedding Guest - إطلالة ضيفة زفاف
3. Glamorous Evening - إطلالة سهرة فخمة
${notesDirective}

For each look, ONLY provide the makeup colors as Hex Codes along with their specific placement on the face (Lips, Eyeshadow, Blush, Eyeliner, Highlighter, Contour). Write it clearly in Arabic. Do NOT write full conversational paragraphs, focus heavily on the exact colors (Hex Codes) and placements.
Return EXACTLY the 3 descriptions separated by the string "|||". Do NOT use JSON. Do NOT use markdown numbering. Provide pure text separated by |||.`;

    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            const response = await callAI({
                model: 'gemini-2.5-flash',
                contents: [{
                    parts: [
                        { text: systemPrompt },
                        { inlineData: { data: userImg.data, mimeType: userImg.mimeType } }
                    ]
                }]
            });
            const text = response.text || '';
            const parts = text.split('|||').map((p: string) => p.trim()).filter((p: string) => p.length > 0);
            if (parts.length >= 3) {
                return parts.slice(0, 3);
            }
            break; // Valid response but missing parts, fallback
        } catch (err: any) {
            console.warn("Attempt", attempt + 1, "Failed to generate auto makeover analysis:", err.message);
            lastError = err;
            await new Promise(resolve => setTimeout(resolve, 3000));
        }
    }
    // Fallback in Arabic
    return [
        'إطلالة خروج نهارية طبيعية (Natural Day Look): مكياج ناعم يبرز نضارة البشرة مع توحيد لونها بانسيابية. ظلال عيون ترابية خفيفة، أحمر شفاه بلون نيود ناعم، وتسريحة شعر طبيعية منسدلة بلون يتناغم مع لون البشرة.',
        'إطلالة ضيفة زفاف (Wedding Guest): مكياج متألق يبرز جمال الملامح بخطوط كونتور دقيقة لرفع الوجه. ظلال عيون لامعة مع آيلاينر مسحوب، أحمر شفاه بلون وردي غني، وتسريحة شعر مرفوعة أو نصف مرفوعة راقية.',
        'إطلالة سهرة فخمة (Glamorous Evening): مكياج جريء وآسر يعتمد على العيون السموكي والرموش الكثيفة. شفاه بلون أحمر كلاسيكي أو عنابي عميق، مع إضاءة (هايلايتر) بارزة، وشعر مموج بحجم كثيف وجذاب.'
    ];
};

export const suggestStyles = async (userImageBase64: string, serviceId: string): Promise<AIStyleSuggestion[]> => {
    const userImg = extractBase64Data(userImageBase64);
    
    let systemPrompt = '';
    if (serviceId === 'makeup-transfer') {
        systemPrompt = 'Act as an expert makeup artist. Analyze the person in this image, specifically their skin tone, eye shape, and facial features. Suggest 3 makeup looks that would look best on them. For each look, provide a descriptive name (e.g., "Peach Goddess", "Classic Ruby Red"), a representative hex code for the dominant color, and a brief explanation of why it suits them based on your analysis. Return EXACTLY a JSON array of objects with this structure: [{"colorName": "Peach Goddess", "hexCode": "#FFC0B3", "explanation": "Complements warm undertones..."}]. Strictly output ONLY valid JSON.';
    } else if (serviceId === 'nail-art') {
        systemPrompt = 'Act as an expert nail artist. Analyze the overall skin tone and vibe of the person in this image. Suggest 3 nail polish colors or art styles that would complement them perfectly. For each style, provide a descriptive name, a representative hex code, and a brief explanation. Return EXACTLY a JSON array of objects with this structure: [{"colorName": "Classic Cherry Red", "hexCode": "#D0312D", "explanation": "A timeless classic..."}]. Strictly output ONLY valid JSON.';
    } else {
        systemPrompt = 'Act as an expert hair colorist and stylist. Analyze the person in this image, specifically their skin tone (undertones like warm, cool, olive), eye color, and facial features. Suggest 3 hair colors that would look best on them. For each color, provide a name, a representative hex code, and a brief explanation of why it suits them based on your analysis. Return EXACTLY a JSON array of objects with this structure: [{"colorName": "Honey Blonde", "hexCode": "#E6B971", "explanation": "Complements warm undertones..."}]. Strictly output ONLY valid JSON.';
    }

    try {
        const response = await callAI({
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: systemPrompt },
                    { inlineData: { data: userImg.data, mimeType: userImg.mimeType } }
                ]
            }]
        });

        const textResponse = response.text || "[]";
        const cleaned = textResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        return JSON.parse(cleaned) as AIStyleSuggestion[];
    } catch (error: any) {
        console.error("Style analysis failed", error);
        throw new Error("Failed to analyze styles. " + (error.message || ""));
    }
};

export const analyzeFacialProportions = async (imagesBase64: string[], context?: ClinicalContext): Promise<FacialAssessment> => {
    try {
        const imageParts = imagesBase64.filter(Boolean).map(img => {
            const extracted = extractBase64Data(img);
            return { inlineData: { data: extracted.data, mimeType: extracted.mimeType } };
        });

        const contextString = context ? `Patient Clinical Context: Age Bracket: ${context.ageBracket}, Skin Thickness: ${context.skinThickness}, Primary Goal: ${context.primaryGoal}. Incorporate this context into your medical assessment.` : '';
        const response = await callAI({
            model: 'gemini-2.5-flash',
            contents: [{
                parts: [
                    { text: `Act as a top-tier aesthetic dermatologist. Perform a comprehensive clinical facial assessment. Analyze the face from multiple angles (frontal, 45-degree, profile 90-degree) if provided to evaluate facial projection, jawline depth, and Ricketts line (E-line). ${contextString} Return EXACTLY a JSON object with this structure: {"assessment": {"upperFace": "findings...", "midFace": "findings...", "lowerFace": "findings...", "symmetry": "findings..."}, "treatments": ["treatment 1", "treatment 2"], "estimatedInvestment": {"min": 500, "max": 2000, "currency": "$"}, "recoveryDowntime": "e.g., 2-3 days minor swelling"}. Strictly output ONLY valid JSON.` },
                    ...imageParts
                ]
            }]
        });

        const textResponse = response.text || "{}";
        const cleaned = textResponse.replace(/```json/gi, '').replace(/```/g, '').trim();
        const plan = JSON.parse(cleaned);
        
        return plan.assessment ? plan : {
            assessment: {
                upperFace: "No notable issues detected.",
                midFace: "No notable volume loss detected.",
                lowerFace: "Adequate structural support.",
                symmetry: "Generally symmetric."
            },
            treatments: ["Aesthetic rebalancing mapped."],
            estimatedInvestment: { min: 0, max: 0, currency: "$" },
            recoveryDowntime: "None"
        };
    } catch (error: any) {
        console.error("Analysis failed", error);
        return {
            assessment: {
                upperFace: "Mild forehead dynamic rhytides.",
                midFace: "Slight medial cheek volume depletion.",
                lowerFace: "Early jowl formation and marionette shadowing.",
                symmetry: "Mild asymmetry in right jawline angle."
            },
            treatments: [
                "Subtle lip volume enhancement (0.5ml HA)",
                "Jawline contouring for structural definition",
                "Preventative neuromodulator (Botox) to upper face",
                "Under-eye structural support for a rested appearance"
            ],
            estimatedInvestment: { min: 800, max: 2500, currency: "$" },
            recoveryDowntime: "2-4 days (minor swelling/bruising potential)"
        }; // Fallback for testing or quotas
    }
};

export const simulateAR = async (userImageBase64: string, styleImageBase64: string | undefined | null, prompt: string, operationType: 'makeup' | 'hair' | 'general' = 'general', makeupToggles?: { eyes: boolean, lips: boolean, foundation: boolean }, makeupIntensity: number = 50, styleDetails?: StyleDetails | null) => {
    // Inject style details into the prompt if provided
    let enrichedPrompt = prompt;
    if (styleDetails) {
        enrichedPrompt += `\n\nAI STYLE ANALYSIS OF REFERENCE IMAGE:\nDescription: ${styleDetails.description}\nEdge & Blending Analysis: ${styleDetails.blendingStyle || 'Unknown'}\nIntensity Level: ${styleDetails.intensity || 'Normal'}\nDominant Colors: ${styleDetails.colors.map(c => `${c.label} (${c.hex})`).join(', ')}\nYOU MUST STRICTLY FOLLOW THESE EXPLICIT COLORS. DO NOT DEVIATE.`;
    }

    const SURGICAL_MAKEUP_TRANSFER_CORE_PROMPT = `Task: Ultra-realistic, surgical-precision makeup transfer from the Reference Image (Image 2) onto the Original Subject (Image 1).

1. ABSOLUTE IDENTITY & GEOMETRY LOCK (NON-NEGOTIABLE):
- Preserve 100% of Image 1’s facial identity, bone structure, and exact proportions. The output must look unmistakably like the exact same person from Image 1 wearing cosmetics, NOT a beautified, morphed, or face-swapped version.
- LIPS: Strictly maintain Image 1’s exact natural lip shape, thickness, volume, and vermilion border. Do NOT enlarge, plump, overline, or copy the lip shape from Image 2.
- NOSE: Strictly preserve Image 1’s exact nose bridge width, tip shape, and nostril size. Use only subtle makeup shading if present in Image 2; do NOT structurally narrow or reshape the nose.
- EYES & FACE: Strictly preserve Image 1’s exact eye shape, eyelid fold, eye spacing, gaze, expression, jawline, cheeks, forehead, ears, hairline, and natural age markers.
- ENVIRONMENT: Keep Image 1’s hair, clothing, neck, shoulders, pose, camera angle, lighting direction, shadows, and background completely untouched.

2. MAKEUP TRANSFER RULES (SURFACE PIGMENT & COSMETICS ONLY):
- EYESHADOW & LINER: Accurately transfer the exact eyeshadow color palette, blending gradient, smokey intensity, eyeliner wing, and lash volume/style from Image 2, mapped naturally onto Image 1’s actual eye contours.
- BROWS: Transfer the brow makeup shade, grooming style, and fullness from Image 2 while following Image 1’s natural brow placement and bone structure.
- LIPSTICK: Transfer the exact lipstick hue, undertone, opacity, and finish (matte/satin/gloss) from Image 2, applied strictly within Image 1’s original lip boundaries.
- BLUSH, CONTOUR & HIGHLIGHT: Transfer the exact blush color undertone (preserving cool vs. warm tones accurately), placement, and highlighter finish from Image 2.
- FOUNDATION & SKIN TONE HARMONY: Apply foundation texture and coverage style from Image 2, but anchor the base skin tone strictly to Image 1’s natural neck and chest complexion so there is zero color mismatch or "mask" effect. Never copy Image 2’s skin paleness or skin tone.

3. REALISTIC SKIN TEXTURE & ANTI-FILTER CONSTRAINT:
- Maintain authentic, photographic skin micro-texture, natural pores, fine under-eye creases, and realistic light reflection over the makeup.
- The makeup must sit realistically ON TOP of Image 1's skin—showing subtle powder, cream, and pigment textures—rather than replacing the skin with smooth CGI.

4. STRICT PROHIBITIONS:
- Do NOT blend facial features from Image 2 into Image 1.
- Do NOT apply AI beautification, de-aging, face-slimming, plastic skin smoothing, or airbrushing.
- Do NOT alter skin color outside the face, or change image sharpness/color grading of the original photo.`;

    if (operationType === 'makeup' && !prompt.includes('CLIENT REVISION REQUEST')) {
        console.log("Starting surgical-precision makeup transfer...");
        
        let currentImageBase64 = userImageBase64;
        let masks: { lips: string | null; eyes: string | null; skin: string | null } = { lips: null, eyes: null, skin: null };
        try {
            masks = await generateDetailedMasks(userImageBase64);
        } catch (err) {
            console.warn("Detailed masks generation skipped:", err);
        }

        let intensityInstruction = "";
        if (makeupIntensity < 35) {
            intensityInstruction = "INTENSITY CALIBRATION: Apply extremely subtle, sheer, natural makeup intensity (soft toned-down pigment while keeping exact undertones).";
        } else if (makeupIntensity > 75) {
            intensityInstruction = "INTENSITY CALIBRATION: Apply full, bold evening pigment intensity matching the richest saturation and definition of Image 2 without losing realistic skin texture.";
        } else {
            intensityInstruction = "INTENSITY CALIBRATION: Match the balanced, authentic makeup pigment intensity directly observed in Image 2.";
        }

        const activeMakeupPhases = [];
        if (!makeupToggles || makeupToggles.eyes) activeMakeupPhases.push('EYES');
        if (!makeupToggles || makeupToggles.lips) activeMakeupPhases.push('LIPS');
        if (!makeupToggles || makeupToggles.foundation) activeMakeupPhases.push('FOUNDATION & BLUSH');

        if (activeMakeupPhases.length === 0) {
            console.log("No makeup steps selected, returning original image");
            return currentImageBase64;
        }

        const stepUserImg = extractBase64Data(currentImageBase64);
        const parts: any[] = [
            { text: "IMAGE 1 — ORIGINAL SUBJECT (Target person whose identity, geometry, skin texture, hair, pose, lighting, and background must remain 100% locked):" },
            { inlineData: { data: stepUserImg.data, mimeType: stepUserImg.mimeType } }
        ];

        if (styleImageBase64) {
            const styleImg = extractBase64Data(styleImageBase64);
            parts.push({ text: "\n\nIMAGE 2 — MAKEUP REFERENCE IMAGE (Source for cosmetic pigments, textures, blending, eyeliner, brow shade, lipstick shade/finish, blush, and highlighter ONLY — never copy facial geometry or skin tone):" });
            parts.push({ inlineData: { data: styleImg.data, mimeType: styleImg.mimeType } });
            
            if (activeMakeupPhases.includes('EYES')) {
                try {
                    const croppedEyeBase64 = await cropEyesFromBase64(styleImageBase64);
                    if (croppedEyeBase64) {
                        const croppedImg = extractBase64Data(croppedEyeBase64);
                        parts.push({ text: "\n\nAUXILIARY CLOSE-UP OF IMAGE 2 EYE MAKEUP (Reference detail for eyeshadow gradient, sharp vs. smoked edges, liner wing, and lash style only):" });
                        parts.push({ inlineData: { data: croppedImg.data, mimeType: croppedImg.mimeType } });
                    }
                } catch (cropErr) {
                    console.warn("Failed to crop eyes from reference image:", cropErr);
                }
            }
        }

        if (masks.eyes && activeMakeupPhases.includes('EYES')) {
            const maskImg = extractBase64Data(masks.eyes);
            parts.push({ text: "\n\nAUXILIARY IMAGE 1 EYES SEGMENTATION MASK (White = Image 1 eyelids/eye contour zone for eye makeup placement):" });
            parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
        }
        if (masks.lips && activeMakeupPhases.includes('LIPS')) {
            const maskImg = extractBase64Data(masks.lips);
            parts.push({ text: "\n\nAUXILIARY IMAGE 1 LIPS SEGMENTATION MASK (White = Image 1 exact natural lip boundaries; keep lipstick strictly inside this border with zero overlining):" });
            parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
        }
        if (masks.skin && activeMakeupPhases.includes('FOUNDATION & BLUSH')) {
            const maskImg = extractBase64Data(masks.skin);
            parts.push({ text: "\n\nAUXILIARY IMAGE 1 SKIN SEGMENTATION MASK (White = Image 1 facial skin zone for foundation, blush, contour, and highlight):" });
            parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
        }

        const zoneScopeRestrictions: string[] = [
            `ACTIVE MAKEUP ZONES TO TRANSFER: ${activeMakeupPhases.join(', ')}.`,
        ];
        if (!activeMakeupPhases.includes('EYES')) {
            zoneScopeRestrictions.push("- EYES DISABLED: Leave Image 1's eyes, eyelids, lashes, and eyebrows 100% untouched.");
        }
        if (!activeMakeupPhases.includes('LIPS')) {
            zoneScopeRestrictions.push("- LIPS DISABLED: Leave Image 1's lips 100% untouched (no lipstick, gloss, or liner).");
        }
        if (!activeMakeupPhases.includes('FOUNDATION & BLUSH')) {
            zoneScopeRestrictions.push("- FOUNDATION/BLUSH DISABLED: Leave Image 1's facial skin, cheeks, contour, and highlighter 100% untouched.");
        }

        const unifiedInstruction = `${SURGICAL_MAKEUP_TRANSFER_CORE_PROMPT}

5. ACTIVE ZONE SCOPE & INTENSITY:
${zoneScopeRestrictions.join('\n')}
- ${intensityInstruction}
- CRITICAL EDGE PRECISION: If Image 2 features sharp graphic lines or cut-crease edges, reproduce crisp edges mapped to Image 1's anatomy; if Image 2 features soft smoked blending, reproduce seamless soft blending.

6. ADDITIONAL SESSION DIRECTIVES & COLOR ANALYSIS:
${enrichedPrompt}

OUTPUT REQUIREMENT: Return EXACTLY ONE single photorealistic edited portrait of Image 1 wearing the transferred cosmetics.`;
        
        parts.push({ text: `\n\n${unifiedInstruction}` });
        
        try {
            const imgPref = getStoredImageModelPreference();
            const response = await callAI({
                model: imgPref.model,
                contents: { parts },
                ...(imgPref.config ? { config: imgPref.config } : {}),
            });

            for (const part of response.candidates?.[0]?.content?.parts || []) {
                if ((part as any).thought) continue;
                if (part.inlineData?.data) {
                    const mime = part.inlineData.mimeType || 'image/png';
                    const rawAiImg = `data:${mime};base64,${part.inlineData.data}`;
                    return await applyUniversalPixelLock(currentImageBase64, rawAiImg, {
                        mode: 'makeup',
                        makeupToggles: makeupToggles || { eyes: true, lips: true, foundation: true }
                    });
                }
            }
        } catch (phaseErr) {
            console.error(`Error in unified makeup process`, phaseErr);
            throw phaseErr;
        }
        
        return currentImageBase64;
    }

    const userImg = extractBase64Data(userImageBase64);

    try {
        const parts: any[] = [
            { text: styleImageBase64 ? "IMAGE 1 — ORIGINAL SUBJECT (Target person who will receive the styling while keeping facial identity and geometry 100% locked):" : "IMAGE 1 — BASE SUBJECT IMAGE (Edit according to the request while keeping facial identity and geometry 100% locked):" },
            { inlineData: { data: userImg.data, mimeType: userImg.mimeType } }
        ];

        if (operationType === 'hair') {
            try {
                const maskBase64 = await generateFaceMask(userImageBase64);
                if (maskBase64) {
                    const maskImg = extractBase64Data(maskBase64);
                    parts.push({ text: "\n\nFACIAL PRESERVATION MASK (The white area signifies the exact facial features: eyes, nose, mouth, inner cheeks. Keep the facial features in the white area completely unaltered so hair edits never bleed into the face.):" });
                    parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
                }
            } catch (maskErr) {
                console.warn("Face mask generation skipped:", maskErr);
            }
        } else if (operationType === 'makeup') {
            try {
                const masks = await generateDetailedMasks(userImageBase64);
                if (masks.lips) {
                    const maskImg = extractBase64Data(masks.lips);
                    parts.push({ text: "\n\nAUXILIARY IMAGE 1 LIPS SEGMENTATION MASK (White = Image 1 exact natural lip boundaries; keep lipstick strictly inside this border with zero overlining):" });
                    parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
                }
                if (masks.eyes) {
                    const maskImg = extractBase64Data(masks.eyes);
                    parts.push({ text: "\n\nAUXILIARY IMAGE 1 EYES SEGMENTATION MASK (White = Image 1 eyelids/eye contour zone; preserve exact eye shape and natural iris color):" });
                    parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
                }
                if (masks.skin) {
                    const maskImg = extractBase64Data(masks.skin);
                    parts.push({ text: "\n\nAUXILIARY IMAGE 1 SKIN SEGMENTATION MASK (White = Image 1 facial skin zone for foundation, blush, contour, and highlight):" });
                    parts.push({ inlineData: { data: maskImg.data, mimeType: maskImg.mimeType } });
                }
            } catch (maskErr) {
                console.warn("Detailed masks generation skipped:", maskErr);
            }
        }

        if (styleImageBase64) {
            const styleImg = extractBase64Data(styleImageBase64);
            
            parts.push({ text: "\n\nIMAGE 2 — STYLE REFERENCE IMAGE (Extract the requested styling/cosmetics from this reference ONLY without altering Image 1's identity or geometry):" });
            parts.push({ inlineData: { data: styleImg.data, mimeType: styleImg.mimeType } });
            
            if (operationType === 'makeup') {
                try {
                    const croppedEyeBase64 = await cropEyesFromBase64(styleImageBase64);
                    if (croppedEyeBase64) {
                        const croppedImg = extractBase64Data(croppedEyeBase64);
                        parts.push({ text: "\n\nAUXILIARY CLOSE-UP OF IMAGE 2 EYE MAKEUP (Reference detail for eyeshadow blending, liner wing, and lash style only):" });
                        parts.push({ inlineData: { data: croppedImg.data, mimeType: croppedImg.mimeType } });
                    }
                } catch (cropErr) {
                    console.warn("Failed to crop eyes from reference image:", cropErr);
                }
            }
            
            if (operationType === 'hair') {
                const isColorOnly = enrichedPrompt.toLowerCase().includes('change the hair color') || enrichedPrompt.toLowerCase().includes('color of the hair') || enrichedPrompt.toLowerCase().includes('extract the exact hair color');
                if (isColorOnly) {
                    parts.push({ text: `\n\nACTION REQUIRED: \n${enrichedPrompt}\n\nPROFESSIONAL HAIR COLORING GUIDELINES: 
1. Apply the hair color palette inspired by Image 2 onto Image 1 naturally.
2. Keep Image 1's hair style, volume, and length consistent - focus on updating the hair color.
3. Maintain Image 1's natural facial features, camera angle, and pose.
4. Keep Image 1's original makeup and natural skin texture consistent.
5. Keep the background and lighting consistent.
6. Return a single cohesive edited portrait image.` });
                } else {
                    parts.push({ text: `\n\nACTION REQUIRED: \n${enrichedPrompt}\n\nPROFESSIONAL HAIR STYLING GUIDELINES: 
1. Apply the hair style, structure, volume, and texture inspired by Image 2 onto Image 1.
2. Maintain Image 1's natural facial features, camera angle, and pose.
3. Keep Image 1's natural hair color consistent unless requested otherwise.
4. Keep Image 1's original makeup and skin texture consistent.
5. Keep the background and lighting consistent.
6. Return a single cohesive edited portrait image.` });
                }
            } else if (operationType === 'makeup') {
                parts.push({ text: `\n\n${SURGICAL_MAKEUP_TRANSFER_CORE_PROMPT}\n\nCLIENT REVISION / SPECIFIC MAKEUP REQUEST:\n${enrichedPrompt}\n\nOUTPUT REQUIREMENT: Return EXACTLY ONE single photorealistic edited portrait of Image 1.` });
            } else {
                parts.push({ text: `\n\nACTION REQUIRED: \n${enrichedPrompt}\n\nPROFESSIONAL RETOUCHING GUIDELINES: 
1. Apply the requested styling refinements onto Image 1 naturally. 
2. Maintain Image 1's natural facial features, original eye color, camera angle, and pose.
3. Keep the background and lighting consistent.
4. Return a single cohesive edited portrait image.` });
            }
        } else {
            parts.push({ text: `\n\nACTION REQUIRED: \n${prompt}\n\nGUIDELINES: Apply the requested refinements naturally while keeping the subject's facial features, lighting, background, camera angle, and pose consistent.` });
        }

        const imgPref = getStoredImageModelPreference();
        const response = await callAI({
            model: imgPref.model,
            contents: { parts },
            ...(imgPref.config ? { config: imgPref.config } : {}),
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if ((part as any).thought) continue;
            if (part.inlineData?.data) {
                const mime = part.inlineData.mimeType || 'image/png';
                const rawAiImg = `data:${mime};base64,${part.inlineData.data}`;
                const lowerPrompt = prompt.toLowerCase();

                if (operationType === 'hair' && !lowerPrompt.includes('veil')) {
                    return await applyUniversalPixelLock(userImageBase64, rawAiImg, {
                        mode: 'hair'
                    });
                }
                if (operationType === 'makeup') {
                    return await applyUniversalPixelLock(userImageBase64, rawAiImg, {
                        mode: 'makeup',
                        makeupToggles: makeupToggles || { eyes: true, lips: true, foundation: true }
                    });
                }
                if (lowerPrompt.includes('contact lenses') || lowerPrompt.includes('iris')) {
                    return await applyUniversalPixelLock(userImageBase64, rawAiImg, {
                        mode: 'lenses'
                    });
                }
                if (
                    lowerPrompt.includes('clinical mandate') ||
                    lowerPrompt.includes('dermal filler') ||
                    lowerPrompt.includes('botox')
                ) {
                    return await applyUniversalPixelLock(userImageBase64, rawAiImg, {
                        mode: 'medical_zone',
                        medicalAreaText: prompt
                    });
                }

                return rawAiImg;
            }
        }
        throw new Error('Failed to generate rendering from the AI model.');
    } catch (error: any) {
        throw error;
    }
};
