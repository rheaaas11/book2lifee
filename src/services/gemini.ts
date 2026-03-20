import { GoogleGenAI, Type, Modality, ThinkingLevel } from "@google/genai";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY as string });

const withRetry = async <T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> => {
  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      // Check for API key invalid/expired
      if (error.message?.toLowerCase().includes('api key')) {
        throw new Error('API_KEY_EXPIRED');
      }

      // Check for quota exceeded (hard limit)
      if (error.message?.includes('exceeded your current quota') || error.status === 'RESOURCE_EXHAUSTED' || error.code === 429) {
        throw new Error('You have exceeded your API quota. Please check your billing details at https://ai.google.dev/gemini-api/docs/rate-limits.');
      }

      // Retry on 500/503 (Internal/Service Unavailable) or temporary 429 (Too Many Requests)
      const isRetryable = error.message?.includes('503') || 
                          error.status === 503 ||
                          error.message?.includes('500') ||
                          error.status === 500;
      
      if (isRetryable && i < maxRetries - 1) {
        const delay = Math.pow(2, i) * 1000 + Math.random() * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
};

export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface SceneConcept {
  title: string;
  description: string;
  characters_present: string[];
  atmosphere: string;
  video_prompt: string;
  subtitles: string;
  dialogue: DialogueLine[];
}

export interface LiteratureAnalysis {
  themes: { title: string; explanation: string }[];
  symbolism: { item: string; meaning: string }[];
  motifs: string[];
  conflict: string;
  literary_choices: string;
}

export interface SoundtrackPlaylist {
  mode: 'Cinematic Score' | 'Character Playlist' | 'Reader Mood Mode';
  songs: { 
    title: string; 
    artist: string; 
    reason: string; 
    youtubeLink: string;
    phase?: 'Opening atmosphere' | 'Rising tension' | 'Climax' | 'Resolution';
    character?: string;
  }[];
}

export const generateSoundtrack = async (passage: string): Promise<SoundtrackPlaylist[]> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Use flash for speed
      contents: `Analyze the following passage and generate 3 playlists (Cinematic Score, Character Playlist, Reader Mood Mode) with 10 songs each.
      For each song, provide a YouTube link.
      For the 'Cinematic Score' mode, organize the 10 songs into these phases: 'Opening atmosphere', 'Rising tension', 'Climax', 'Resolution'.
      For the 'Character Playlist' mode, identify the main character(s) and generate 10 songs total, attributing each song to a specific character based on their emotional state, motivations, and internal conflict in the scene.
      For the 'Reader Mood Mode', analyze the passage's mood, atmosphere, emotional intensity, and narrative themes to generate 10 songs that capture the reader's emotional experience.
      Passage: ${passage}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mode: { type: Type.STRING, enum: ['Cinematic Score', 'Character Playlist', 'Reader Mood Mode'] },
              songs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    artist: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    youtubeLink: { type: Type.STRING },
                    phase: { type: Type.STRING, enum: ['Opening atmosphere', 'Rising tension', 'Climax', 'Resolution'] },
                    character: { type: Type.STRING }
                  },
                  required: ["title", "artist", "reason", "youtubeLink"]
                }
              }
            },
            required: ["mode", "songs"]
          }
        }
      }
    });
    return JSON.parse(response.text || '[]');
  });
};

export interface CharacterProfile {
  name: string;
  appearance: string;
  clothing: string;
  expression: string;
  environment: string;
  image_prompt: string;
}

export interface CharacterInsights {
  perspective: string;
  emotions: string[];
  key_dialogue: string[];
}

export const getCharacterInsights = async (characterName: string, passage: string): Promise<CharacterInsights> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze the passage from the perspective of the character: ${characterName}.
      
      Passage:
      "${passage}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: `You are an expert literary analyst. Provide a deep dive into the character's inner mind for this specific scene.
        - Perspective: Describe how they perceive the scene, their internal thoughts, and their hidden motivations.
        - Emotions: List their primary emotions in this scene.
        - Key Dialogue: Extract or paraphrase key dialogue lines that best represent their state of mind.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            perspective: { type: Type.STRING, description: "A deep dive into the character's inner mind, thoughts, and motivations in this scene." },
            emotions: { type: Type.ARRAY, items: { type: Type.STRING } },
            key_dialogue: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["perspective", "emotions", "key_dialogue"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  });
};
export const visualizePage = async (passage: string, style: string = 'live-action'): Promise<SceneConcept> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Read this book passage and identify the most cinematic and emotionally resonant moment to bring to life.
      
      Passage:
      "${passage}"
      
      Style: ${style}
      
      Create a vivid visualization concept for a reader. Focus on the feeling and the imagery, not technical camera directions.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: `You are Book2Life, a magical companion for readers. 
        Your goal is to help readers see the world of their books with absolute fidelity to the text.
        Identify the most visually stunning moment in the text.
        The video_prompt should be extremely immersive, describing a 45-second cinematic sequence with hyper-realistic details strictly from the passage. 
        Focus on:
        - Sensory details (textures, smells described as visual cues, specific lighting like "golden hour" or "dappled moonlight").
        - Micro-movements (a character's hand trembling, a single tear, the way fabric moves in the wind).
        - Environmental storytelling (weather, background activity, the specific architecture or nature described).
        - Incorporate the requested style: ${style}.
        If there is dialogue in the passage, describe the characters speaking it in the video prompt.
        Make the prompt descriptive (around 150-200 words) to ensure the AI video generator has enough context for a high-fidelity result.
        STRICT RULE: DO NOT add elements not present or implied by the passage. If the passage is vague, describe the vagueness visually rather than inventing details.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING, description: "A vivid, evocative description of the scene for a reader." },
            characters_present: { 
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            atmosphere: { type: Type.STRING },
            video_prompt: { type: Type.STRING },
            subtitles: { 
              type: Type.STRING, 
              description: "A short, evocative English subtitle or caption for the scene, capturing the essence of the moment or key dialogue." 
            },
            dialogue: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  text: { type: Type.STRING }
                },
                required: ["speaker", "text"]
              },
              description: "A list of dialogue lines from the passage. IMPORTANT: Limit to EXACTLY 2 main speakers for clear audio synchronization. Keep it concise (max 4 lines total)."
            }
          },
          required: ["title", "description", "characters_present", "atmosphere", "video_prompt", "subtitles", "dialogue"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  });
};

export const analyzeLiterature = async (passage: string): Promise<LiteratureAnalysis> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Perform a deep literary analysis of the following passage for students and literature enthusiasts.
      
      Passage:
      "${passage}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: "You are a world-class literature professor. Analyze the passage for themes, symbolism, motifs, conflict, and the author's literary choices. Provide insightful, academic yet accessible explanations.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            themes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  explanation: { type: Type.STRING }
                },
                required: ["title", "explanation"]
              }
            },
            symbolism: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  item: { type: Type.STRING },
                  meaning: { type: Type.STRING }
                },
                required: ["item", "meaning"]
              }
            },
            motifs: { type: Type.ARRAY, items: { type: Type.STRING } },
            conflict: { type: Type.STRING },
            literary_choices: { type: Type.STRING, description: "Analysis of the author's specific choices in language, structure, or tone." }
          },
          required: ["themes", "symbolism", "motifs", "conflict", "literary_choices"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  });
};

export const getCharacterProfile = async (name: string, passage: string): Promise<CharacterProfile> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Based on this passage, create a detailed visual profile for the character: ${name}.
      
      Passage:
      "${passage}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: "Create a detailed visual profile for a character. Focus on how a reader would imagine them.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            appearance: { type: Type.STRING },
            clothing: { type: Type.STRING },
            expression: { type: Type.STRING },
            environment: { type: Type.STRING },
            image_prompt: { type: Type.STRING, description: "A detailed prompt for generating a high-quality portrait of this character." }
          },
          required: ["name", "appearance", "clothing", "expression", "environment", "image_prompt"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  });
};

export const generateCharacterPortrait = async (prompt: string): Promise<string> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: {
        parts: [{ text: `A high-quality, cinematic character portrait. ${prompt}. Masterpiece, highly detailed, expressive lighting.` }]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: "1K"
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image generated");
  });
};

export const startCharacterChat = (characterName: string, profile: CharacterProfile, passage: string) => {
  const ai = getAI();
  return ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction: `You are ${characterName} from the book. 
      Here is your profile: ${JSON.stringify(profile)}. 
      Here is the context of the scene: ${passage}.
      Speak to the reader as if you are truly this character. Stay in character at all times. 
      Be evocative, mysterious, or friendly depending on your personality in the book.`
    }
  });
};

export const generateSceneAudio = async (dialogue: DialogueLine[]): Promise<string | null> => {
  if (dialogue.length === 0) return null;

  return withRetry(async () => {
    const ai = getAI();

    // Map speakers to voices
    const voices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
    const speakerVoices = dialogue.reduce((acc, d) => {
      if (!acc.find(sv => sv.speaker === d.speaker)) {
        acc.push({
          speaker: d.speaker,
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voices[acc.length % voices.length] }
          }
        });
      }
      return acc;
    }, [] as any[]);

    if (speakerVoices.length === 0) return null;

    if (speakerVoices.length === 1) {
      // Single speaker TTS
      const speaker = speakerVoices[0];
      const prompt = `Say the following as ${speaker.speaker}:
      
      ${dialogue.map(d => d.text).join('\n')}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: speaker.voiceConfig
          }
        }
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        return `data:audio/wav;base64,${base64Audio}`;
      }
      return null;
    }

    // Limit to exactly 2 speakers for multi-speaker TTS
    const finalSpeakers = speakerVoices.slice(0, 2);
    const finalDialogue = dialogue.filter(d => finalSpeakers.some(s => s.speaker === d.speaker));

    const prompt = `TTS the following conversation between ${finalSpeakers.map(s => s.speaker).join(' and ')}. 
    Ensure each speaker's lines are attributed correctly to their respective voices.
    
    ${finalDialogue.map(d => `${d.speaker}: ${d.text}`).join('\n')}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: finalSpeakers
          }
        }
      }
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return `data:audio/wav;base64,${base64Audio}`;
    }
    return null;
  });
};

export const startVideoGeneration = async (prompt: string, style: string = 'live-action') => {
  return withRetry(async () => {
    const ai = getAI();
    return await ai.models.generateVideos({
      model: 'veo-3.1-fast-generate-preview', // Use fast model for hackathon speed
      prompt: `A masterpiece ${style} scene. ${prompt}. Immersive atmosphere, hyper-detailed textures, cinematic lighting, high fidelity. STRICTLY follow the provided description. Do not add external elements.`,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9'
      }
    });
  });
};

export const generateSpeech = async (text: string, voiceName: string = 'Kore'): Promise<string | null> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Say cheerfully: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return `data:audio/wav;base64,${base64Audio}`;
    }
    return null;
  });
};

export const extendVideo = async (previousVideo: any, prompt: string) => {
  return withRetry(async () => {
    const ai = getAI();
    return await ai.models.generateVideos({
      model: 'veo-3.1-generate-preview',
      prompt: `The scene continues: ${prompt}. Maintain consistency, fluid motion, cinematic quality.`,
      video: previousVideo,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: previousVideo?.aspectRatio || '16:9'
      }
    });
  });
};

export const getOperationStatus = async (operation: any) => {
  return withRetry(async () => {
    const ai = getAI();
    return await ai.operations.getVideosOperation({ operation });
  });
};

export const getPOVPrompt = async (characterName: string, scene: SceneConcept, passage: string): Promise<string> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Rewrite the video prompt for this scene to be strictly from the Point of View (POV) of ${characterName}.
      
      Scene Title: ${scene.title}
      Scene Description: ${scene.description}
      Original Video Prompt: ${scene.video_prompt}
      
      Passage Context:
      "${passage}"`,
      config: {
        systemInstruction: `You are Book2Life. Your goal is to adapt a cinematic visualization to a specific character's perspective.
        The new video prompt should describe what ${characterName} sees, feels, and experiences. 
        If it's a first-person POV, describe the world through their eyes (e.g., "We see through ${characterName}'s eyes as they look at..."). 
        If it's a close third-person POV, focus the camera on their reactions and what they are looking at.
        The prompt must be suitable for a 20-second cinematic AI video. Return ONLY the text of the new video prompt.`,
      }
    });

    return response.text || scene.video_prompt;
  });
};

export const getFunFacts = async (passage: string): Promise<string[]> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Provide 5 interesting fun facts about the book or the context of this passage: "${passage}"`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return JSON.parse(response.text || '[]');
  });
};

export const getGenre = async (passage: string): Promise<string> => {
  return withRetry(async () => {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Identify the genre of the following passage (Thriller, Fantasy, Literary Fiction, Adventure): "${passage}"`,
    });
    return response.text?.trim() || 'Literary Fiction';
  });
};

export const fetchVideoBlob = async (uri: string) => {
  const response = await fetch(uri, {
    method: 'GET',
    headers: {
      'x-goog-api-key': process.env.API_KEY as string,
    },
  });
  if (!response.ok) throw new Error('Failed to fetch video');
  return await response.blob();
};


