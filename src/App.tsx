import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  User, 
  ChevronRight, 
  Loader2, 
  BookOpen,
  Eye,
  Play,
  AlertCircle,
  Key,
  MessageSquare,
  X,
  Send,
  ArrowLeft,
  Image as ImageIcon,
  Music,
  Library, 
  Layers, 
  Palette, 
  History, 
  FileText, 
  Search,
  Clock,
  Trash2,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  visualizePage, 
  SceneConcept, 
  startVideoGeneration, 
  getOperationStatus, 
  fetchVideoBlob,
  getCharacterProfile,
  generateCharacterPortrait,
  startCharacterChat,
  getPOVPrompt,
  analyzeLiterature,
  generateSceneAudio,
  extendVideo,
  generateSoundtrack,
  CharacterProfile,
  CharacterInsights,
  getCharacterInsights,
  LiteratureAnalysis,
  SoundtrackPlaylist,
  getFunFacts,
  getGenre,
  generateSpeech
} from './services/gemini';
import { Soundtrack } from './components/Soundtrack';
import { AnimatedBook } from './components/AnimatedBook';
import { CharacterInsightsPanel } from './components/CharacterInsightsPanel';

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface HistoryItem {
  id: string;
  passage: string;
  scene: SceneConcept;
  analysis: LiteratureAnalysis;
  timestamp: number;
  style: string;
}

export default function App() {
  const [passage, setPassage] = useState('');
  const [genre, setGenre] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [scene, setScene] = useState<SceneConcept | null>(null);
  const [analysis, setAnalysis] = useState<LiteratureAnalysis | null>(null);
  const [activeTab, setActiveTab] = useState<'visualize' | 'library' | 'analysis' | 'soundtrack'>('visualize');
  const [selectedStyle, setSelectedStyle] = useState('live-action');
  const [searchQuery, setSearchQuery] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem('book2life_history');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('book2life_history', JSON.stringify(history));
  }, [history]);

  // Video states
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [pollingStatus, setPollingStatus] = useState<string>('');
  const [soundtrack, setSoundtrack] = useState<SoundtrackPlaylist[] | null>(null);
  const [soundtrackLoading, setSoundtrackLoading] = useState(false);
  const [currentSong, setCurrentSong] = useState<any | null>(null);
  const [funFacts, setFunFacts] = useState<string[]>([]);
  const [currentFactIndex, setCurrentFactIndex] = useState(0);
  const [factAudioUrl, setFactAudioUrl] = useState<string | null>(null);
  const factAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    setCurrentFactIndex(0);
  }, [funFacts]);

  useEffect(() => {
    if (funFacts.length === 0 || !videoLoading) return;
    const interval = setInterval(() => {
      setCurrentFactIndex(prev => (prev + 1) % funFacts.length);
    }, 8000); // Longer interval to allow speech to finish
    return () => clearInterval(interval);
  }, [funFacts, videoLoading]);

  useEffect(() => {
    if (videoLoading && funFacts[currentFactIndex]) {
      generateSpeech(funFacts[currentFactIndex]).then(url => {
        if (url) setFactAudioUrl(url);
      }).catch(err => {
        console.error('TTS fun fact failed:', err);
        setFactAudioUrl(null);
      });
    }
  }, [currentFactIndex, videoLoading, funFacts]);

  // Character states
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(null);
  const [charProfile, setCharProfile] = useState<CharacterProfile | null>(null);
  const [charPortrait, setCharPortrait] = useState<string | null>(null);
  const [charLoading, setCharLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [characterInsights, setCharacterInsights] = useState<CharacterInsights | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [selectedPOV, setSelectedPOV] = useState<string | null>(null);
  const [originalPrompt, setOriginalPrompt] = useState<string | null>(null);
  const [povLoading, setPovLoading] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [currentDemoIndex, setCurrentDemoIndex] = useState(0);
  const [videoOverrides, setVideoOverrides] = useState<Record<string, string>>(() => {
    const saved = localStorage.getItem('pov_video_overrides');
    return saved ? JSON.parse(saved) : {};
  });
  const chatSessionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    localStorage.setItem('pov_video_overrides', JSON.stringify(videoOverrides));
  }, [videoOverrides]);

  const handleVideoOverride = () => {
    const currentId = isDemoMode ? DEMO_SESSIONS[currentDemoIndex].id : 'generated_video';
    const url = prompt("Paste a direct .mp4 video URL:", videoOverrides[currentId] || videoUrl || "");
    if (url) {
      setVideoOverrides(prev => ({ ...prev, [currentId]: url }));
      setVideoUrl(url);
    }
  };
  const audioRef = useRef<HTMLAudioElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatMessages]);

  const handleVisualize = async () => {
    if (!passage.trim()) return;
    setIsDemoMode(false);
    setLoading(true);
    setScene(null);
    setAnalysis(null);
    setVideoUrl(null);
    setVideoError(null);
    setSelectedCharacter(null);
    setCharProfile(null);
    setCharPortrait(null);
    setSelectedPOV(null);
    setFunFacts([]); // Clear previous facts
    
    // Fetch fun facts first to show them while rendering
    getFunFacts(passage).then(setFunFacts);
    getGenre(passage).then(setGenre);

    try {
      const [visualResult, analysisResult, soundtrackResult] = await Promise.all([
        visualizePage(passage, selectedStyle),
        analyzeLiterature(passage),
        generateSoundtrack(passage)
      ]);
      
      setScene(visualResult);
      setAnalysis(analysisResult);
      setSoundtrack(soundtrackResult);
      setOriginalPrompt(visualResult.video_prompt);

      // Add to history
      const newItem: HistoryItem = {
        id: Math.random().toString(36).substr(2, 9),
        passage,
        scene: visualResult,
        analysis: analysisResult,
        timestamp: Date.now(),
        style: selectedStyle
      };
      setHistory(prev => [newItem, ...prev]);
    } catch (error: any) {
      if (error.message === 'API_KEY_EXPIRED') {
        if (window.aistudio) {
          await window.aistudio.openSelectKey();
          // Retry visualization
          await handleVisualize();
        } else {
          alert('API Key expired. Please check your environment variables.');
        }
        return;
      }
      console.error('Visualization failed:', error);
      alert('Failed to visualize page. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadHistory = (item: HistoryItem) => {
    setIsDemoMode(false);
    setPassage(item.passage);
    setScene(item.scene);
    setAnalysis(item.analysis);
    setOriginalPrompt(item.scene.video_prompt);
    setSelectedStyle(item.style);
    setVideoUrl(null);
    setVideoError(null);
    setActiveTab('visualize');
  };

  const handleDeleteHistory = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const handleRenderVideo = async () => {
    if (!scene) return;
    
    setVideoLoading(true);
    setVideoError(null);
    setVideoUrl(null);
    setAudioUrl(null);
    setPollingStatus('Checking API Key...');

    try {
      // Handle AI Studio API key selection if in AI Studio environment
      if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) {
          await window.aistudio.openSelectKey();
        }
      } else if (!process.env.API_KEY && !process.env.GEMINI_API_KEY) {
        setVideoError('API Key is missing. Please set GEMINI_API_KEY in your environment variables.');
        setVideoLoading(false);
        return;
      }

      // Start audio generation in parallel
      const audioPromise = generateSceneAudio(scene.dialogue).then(url => {
        setAudioUrl(url);
        return url;
      }).catch(err => {
        console.error('Audio generation failed:', err);
        return null;
      });

      setPollingStatus('Bringing the scene to life...');
      let operation;
      try {
        operation = await startVideoGeneration(scene.video_prompt, selectedStyle);
      } catch (err: any) {
        setVideoError(`Video generation failed: ${err.message}`);
        setLoading(false);
        return;
      }

      let dots = '';
      const statusInterval = setInterval(() => {
        if (funFacts && funFacts.length > 0) {
          // The currentFactIndex effect handles the status text and audio
          setPollingStatus(funFacts[currentFactIndex]);
        } else {
          dots = dots.length >= 3 ? '' : dots + '.';
          setPollingStatus(`Painting the world${dots}`);
        }
      }, 1000);
      
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Ultra-fast poll for hackathon
        try {
          operation = await getOperationStatus(operation);
        } catch (err: any) {
          clearInterval(statusInterval);
          if (err.message?.includes('Requested entity was not found')) {
            setVideoError('API Key session expired. Please select your key again.');
            if (window.aistudio) {
              await window.aistudio.openSelectKey();
            }
            setVideoLoading(false);
            return;
          }
          throw err;
        }
      }
      clearInterval(statusInterval);

      let videoAsset = operation.response?.generatedVideos?.[0]?.video;
      
      if (videoAsset?.uri) {
        setPollingStatus('Finalizing...');
        const blob = await fetchVideoBlob(videoAsset.uri);
        const url = URL.createObjectURL(blob);
        setVideoUrl(url);
        await audioPromise; // Ensure audio is ready
      } else {
        throw new Error('Video generation failed');
      }
    } catch (error: any) {
      console.error('Video generation failed:', error);
      setVideoError(error.message || 'Failed to render video.');
    } finally {
      setVideoLoading(false);
      setPollingStatus('');
    }
  };

  const handleSelectCharacter = async (name: string) => {
    setSelectedCharacter(name);
    setCharLoading(true);
    setCharProfile(null);
    setCharPortrait(null);
    setChatMessages([]);

    if (isDemoMode && DEMO_DATA.characters[name as keyof typeof DEMO_DATA.characters]) {
      const demoChar = DEMO_DATA.characters[name as keyof typeof DEMO_DATA.characters];
      setCharProfile(demoChar.profile);
      setCharPortrait(demoChar.portrait);
      setCharacterInsights(demoChar.insights);
      chatSessionRef.current = startCharacterChat(name, demoChar.profile, DEMO_DATA.passage);
      setCharLoading(false);
      return;
    }

    try {
      const profile = await getCharacterProfile(name, passage);
      setCharProfile(profile);
      
      // Start chat session
      chatSessionRef.current = startCharacterChat(name, profile, passage);
      
      // Generate portrait
      const portrait = await generateCharacterPortrait(profile.image_prompt);
      setCharPortrait(portrait);
    } catch (error) {
      console.error('Character loading failed:', error);
    } finally {
      setCharLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || !chatSessionRef.current || chatLoading) return;
    
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setChatLoading(true);

    try {
      const result = await chatSessionRef.current.sendMessage(userMsg);
      setChatMessages(prev => [...prev, { role: 'model', text: result.text }]);
    } catch (error) {
      console.error('Chat failed:', error);
      setChatMessages(prev => [...prev, { role: 'model', text: "I'm sorry, I seem to have lost my train of thought..." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSwitchPOV = async (characterName: string) => {
    if (!scene || povLoading) return;
    
    setPovLoading(true);
    setSelectedPOV(characterName);
    setVideoUrl(null); // Reset video when POV changes
    
    if (isDemoMode && DEMO_DATA.pov_prompts[characterName as keyof typeof DEMO_DATA.pov_prompts]) {
      const newPrompt = DEMO_DATA.pov_prompts[characterName as keyof typeof DEMO_DATA.pov_prompts];
      setScene(prev => prev ? { ...prev, video_prompt: newPrompt } : null);
      setPovLoading(false);
      return;
    }

    try {
      const newPrompt = await getPOVPrompt(characterName, scene, passage);
      setScene(prev => prev ? { ...prev, video_prompt: newPrompt } : null);
    } catch (error) {
      console.error('POV switch failed:', error);
      alert('Failed to switch POV. Please try again.');
    } finally {
      setPovLoading(false);
    }
  };

  const handleGetInsights = async (characterName: string) => {
    setInsightsLoading(true);
    setCharacterInsights(null);
    try {
      const insights = await getCharacterInsights(characterName, isDemoMode ? DEMO_DATA.passage : passage);
      setCharacterInsights(insights);
    } catch (error) {
      console.error('Insights failed:', error);
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleLoadDemo = (index: number = 0) => {
    const demo = DEMO_SESSIONS[index];
    setIsDemoMode(true);
    setCurrentDemoIndex(index);
    setPassage(demo.passage);
    setScene(demo.scene);
    setAnalysis(demo.analysis);
    setSoundtrack(demo.soundtrack);
    setVideoUrl(demo.videoUrl);
    setGenre(demo.genre || 'Literary Fiction');
    setOriginalPrompt(demo.scene.video_prompt);
    setActiveTab('visualize');
    
    // Scroll to visualization
    window.scrollTo({ top: 800, behavior: 'smooth' });
  };

  const DEMO_SESSIONS = [
    {
      id: 'gatsby',
      title: "The Great Gatsby",
      subtitle: "The Green Light",
      genre: 'Literary Fiction',
      passage: "He stretched out his arms toward the dark water in a curious way, and, far as I was from him, I could have sworn he was trembling. Involuntarily I glanced seaward—and distinguished nothing except a single green light, minute and far away, that might have been the end of a dock.",
      videoUrl: "https://v.ftcdn.net/04/10/04/10/700_F_410041075_p9Y0Yp0Yp0Yp0Yp0Yp0Yp0Yp0Yp0Yp0.mp4", // More reliable CDN
      poster: "https://images.unsplash.com/photo-1501426026826-31c667bdf23d?auto=format&fit=crop&q=80&w=1000",
      scene: {
        title: "The Green Light",
        description: "Jay Gatsby stands alone on his dock, silhouetted against the moonlight. He reaches a trembling hand toward a distant, pulsing green light across the dark water of the bay, symbolizing his unattainable dreams.",
        characters_present: ["Jay Gatsby", "Nick Carraway"],
        atmosphere: "Yearning, Melancholic, Nocturnal",
        video_prompt: "Cinematic live-action shot. A man in a sharp 1920s tuxedo stands at the edge of a wooden pier at night. The moon reflects off the calm, dark water. He reaches out a trembling hand toward a small, flickering green light on the distant shore. Soft mist rolls over the water. Hyper-realistic textures, melancholic lighting.",
        subtitles: "Gatsby reached out toward the single green light, minute and far away.",
        dialogue: []
      },
      pov_prompts: {
        "Jay Gatsby": "First-person POV through Gatsby's eyes. We see his own hand, slightly trembling, reaching out toward the dark water. In the distance, a single green light pulses rhythmically. The sound of the bay lapping against the dock is audible. The world is a blur of dark blue and misty grey, focused entirely on that one green beacon.",
        "Nick Carraway": "Nick's perspective from a distance. He watches the silhouette of Gatsby on the dock. Gatsby's arm is outstretched, a lonely figure against the vastness of the bay. The green light is visible in the background, a tiny spark of hope in the darkness. The scene feels observational and slightly melancholic."
      },
      analysis: {
        themes: [
          { title: "The American Dream", explanation: "The green light represents Gatsby's hopes and dreams for the future, which are ultimately unattainable." },
          { title: "Yearning and Desire", explanation: "Gatsby's physical reaching toward the light symbolizes his deep emotional longing for Daisy." }
        ],
        symbolism: [
          { item: "The Green Light", meaning: "Hope, the future, and the unattainable past." },
          { item: "The Bay", meaning: "The physical and social barrier between Gatsby and his desires." }
        ],
        motifs: ["Light and Shadow", "Water", "Trembling"],
        conflict: "Man vs. Fate: Gatsby's struggle to reclaim a past that is already gone.",
        literary_choices: "Fitzgerald uses the green light as a powerful visual anchor for the novel's central themes of hope and disillusionment."
      },
      soundtrack: [
        {
          mode: 'Cinematic Score' as const,
          songs: [
            { title: "Gatsby's Theme", artist: "Cinematic Orchestra", reason: "Captures the melancholic yearning of the scene.", youtubeLink: "https://www.youtube.com/watch?v=b8m9zhNAgKs" },
            { title: "The Green Light", artist: "Max Richter", reason: "Ethereal and pulsing like the light itself.", youtubeLink: "https://www.youtube.com/watch?v=2Bb0k9HgQxc" }
          ]
        }
      ],
      characters: {
        "Jay Gatsby": {
          profile: {
            name: "Jay Gatsby",
            appearance: "A handsome man in his early thirties with a short, neat beard and expressive eyes that seem to be looking at something far away.",
            clothing: "A perfectly tailored pink suit with a silver shirt and gold-colored tie.",
            expression: "A look of intense, hopeful yearning mixed with a touch of tragic loneliness.",
            environment: "The end of a long wooden dock at night, misty and quiet.",
            image_prompt: "Hyper-realistic cinematic portrait of Jay Gatsby, 1920s style, standing on a dock at night, green light reflection in eyes."
          },
          insights: {
            perspective: "I am reaching for the past, for a dream that is so close I can almost touch it. Daisy is just across that water, and this green light is the only thing that keeps me going.",
            emotions: ["Yearning", "Hope", "Loneliness"],
            key_dialogue: ["Can't repeat the past? Why of course you can!"]
          },
          portrait: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=1000"
        },
        "Nick Carraway": {
          profile: {
            name: "Nick Carraway",
            appearance: "A clean-cut man in his late twenties with a curious and observant expression.",
            clothing: "A conservative brown wool suit and a simple tie.",
            expression: "Thoughtful, slightly bewildered, and deeply fascinated by his neighbor.",
            environment: "A small, modest cottage next to a grand mansion.",
            image_prompt: "Cinematic portrait of Nick Carraway, observant expression, 1920s attire, soft moonlight."
          },
          insights: {
            perspective: "I am the observer, the one who sees the tragedy unfolding but is powerless to stop it. Gatsby is a mystery, a man made of dreams and shadows.",
            emotions: ["Curiosity", "Awe", "Melancholy"],
            key_dialogue: ["I'm inclined to reserve all judgments."]
          },
          portrait: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=1000"
        }
      }
    },
    {
      id: 'chrysalids',
      title: "The Chrysalids",
      subtitle: "The Dream of the City",
      genre: 'Fantasy',
      passage: "When I was quite small I would sometimes dream of a city - which was strange because it was not like any city I had ever seen. It had buildings that were tall and white, and there were things that flew in the sky like birds, but they were not birds. They were silver and they hummed.",
      videoUrl: "https://v.ftcdn.net/04/24/04/24/700_F_424042400_p9Y0Yp0Yp0Yp0Yp0Yp0Yp0Yp0Yp0Yp0.mp4", // More reliable CDN
      poster: "https://images.unsplash.com/photo-1449156001935-d286362567b7?auto=format&fit=crop&q=80&w=1000",
      scene: {
        title: "The Dream of the City",
        description: "A young David Strorm dreams of a forbidden world—a gleaming, futuristic city of white towers and silver flying machines, a sharp contrast to his primitive, agrarian reality in Waknuk.",
        characters_present: ["David Strorm"],
        atmosphere: "Wonder, Forbidden, Ethereal",
        video_prompt: "Cinematic dream sequence. A vast, futuristic city with towering white skyscrapers under a bright blue sky. Silver, bird-like machines glide silently between the buildings. The architecture is smooth and organic. The lighting is ethereal and overexposed, giving it a dream-like quality. High-fidelity, hyper-detailed.",
        subtitles: "I would sometimes dream of a city... with things that flew in the sky like birds.",
        dialogue: []
      },
      pov_prompts: {
        "David Strorm": "First-person POV through David's eyes as a child. He looks up in awe at the silver machines humming above. The white towers stretch infinitely into the sky. The air feels clean and full of possibility, unlike the dusty fields of Waknuk."
      },
      analysis: {
        themes: [
          { title: "Telepathy and Connection", explanation: "The dream represents David's subconscious connection to a world he doesn't yet understand." },
          { title: "The Forbidden Past", explanation: "The city is a memory of the 'Old People', a civilization destroyed by 'Tribulation'." }
        ],
        symbolism: [
          { item: "The White City", meaning: "A lost utopia, progress, and the forbidden." },
          { item: "Flying Machines", meaning: "Freedom and the technological height of the Old People." }
        ],
        motifs: ["Dreams", "Silver", "Humming"],
        conflict: "Man vs. Society: David's internal world conflicts with the rigid, anti-mutation laws of his community.",
        literary_choices: "Wyndham uses the dream as a powerful hook to establish the post-apocalyptic setting and David's unique perspective."
      },
      soundtrack: [
        {
          mode: 'Cinematic Score' as const,
          songs: [
            { title: "Dream of the City", artist: "Hans Zimmer", reason: "Captures the scale and wonder of the futuristic vision.", youtubeLink: "https://www.youtube.com/watch?v=RxabLA7UQ9k" },
            { title: "Waknuk Fields", artist: "Gustavo Santaolalla", reason: "The grounded, acoustic contrast to the dream.", youtubeLink: "https://www.youtube.com/watch?v=17_8v7mY-7U" }
          ]
        }
      ],
      characters: {
        "David Strorm": {
          profile: {
            name: "David Strorm",
            appearance: "A young boy with curious eyes and a thoughtful expression, looking slightly out of place in his simple farm clothes.",
            clothing: "A rough-spun tunic and trousers, typical of a farm boy in Waknuk.",
            expression: "One of quiet wonder and hidden secrets.",
            environment: "A simple wooden bedroom in a farmhouse, lit by soft morning light.",
            image_prompt: "Cinematic portrait of a young boy, David Strorm, looking thoughtful and curious, soft lighting, rustic setting."
          },
          insights: {
            perspective: "I see things others don't. Not just the city in my dreams, but the thoughts of others. It's a secret I must keep, or the Inspector will find me.",
            emotions: ["Wonder", "Fear", "Isolation"],
            key_dialogue: ["I had a dream... it was a city."]
          },
          portrait: "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&q=80&w=1000"
        }
      }
    }
  ];

  const DEMO_DATA = DEMO_SESSIONS[currentDemoIndex];

  const filteredHistory = history.filter(item => 
    item.scene.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.passage.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getGenreGradient = (genre: string | null) => {
    switch (genre?.toLowerCase()) {
      case 'thriller': return 'bg-gradient-to-br from-[#0D0A08] to-[#450a0a]';
      case 'fantasy': return 'bg-gradient-to-br from-[#0D0A08] to-[#78350f]';
      case 'literary fiction': return 'bg-gradient-to-br from-[#0D0A08] to-[#1e3a8a]';
      case 'adventure': return 'bg-gradient-to-br from-[#0D0A08] to-[#064e3b]';
      default: return 'bg-[#0D0A08]';
    }
  };

  return (
    <div className={cn("min-h-screen text-white selection:bg-[#F97316]/30 selection:text-[#F97316] transition-colors duration-1000", getGenreGradient(genre))}>
      {/* Background Effects */}
      <div className="fixed inset-0 cinematic-gradient pointer-events-none" />
      <div className="fixed inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-10 pointer-events-none" />

      <main className="relative z-10 max-w-7xl mx-auto px-6 py-12 lg:py-20">
        {/* Header */}
        <header className="mb-12 text-center">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 mb-6"
          >
            <Sparkles className="w-4 h-4 text-[#F97316]" />
            <span className="text-xs font-mono uppercase tracking-widest text-white/60 text-glow">Reader's Companion</span>
          </motion.div>
          
          <motion.h1
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-6xl lg:text-8xl font-serif font-bold tracking-tighter mb-4 text-glow"
          >
            Book2Life
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-white/60 max-w-xl mx-auto text-lg font-serif italic leading-relaxed"
          >
            Step inside the pages of your favorite books.
          </motion.p>
        </header>

        {/* Animated Book */}
        <div className="my-12">
          <AnimatedBook />
        </div>

        {/* Demo Mode Section */}
        <motion.section 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mb-16"
        >
          <div className="grid md:grid-cols-2 gap-6">
            {DEMO_SESSIONS.map((demo, idx) => (
              <div key={demo.id} className="glass rounded-[2rem] p-1 border border-white/10 overflow-hidden group">
                <div className="relative aspect-[16/9] rounded-[1.8rem] overflow-hidden">
                  <video 
                    src={demo.videoUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-opacity duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8">
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.6 + (idx * 0.1) }}
                      className="space-y-4"
                    >
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f27d26]/20 border border-[#f27d26]/30 mb-2">
                        <Sparkles className="w-3 h-3 text-[#f27d26]" />
                        <span className="text-[10px] font-mono uppercase tracking-widest text-[#f27d26]">Demo {idx + 1}</span>
                      </div>
                      <h2 className="text-3xl font-serif font-bold text-white text-glow">{demo.title}</h2>
                      <p className="text-white/60 max-w-xs mx-auto text-sm font-serif italic">
                        {demo.subtitle}
                      </p>
                      <button
                        onClick={() => handleLoadDemo(idx)}
                        className="mt-4 px-6 py-3 rounded-xl bg-white text-black font-bold flex items-center gap-3 hover:bg-[#f27d26] hover:text-white transition-all group/btn mx-auto"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Experience Scene
                        <ChevronRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                      </button>
                    </motion.div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Navigation Tabs */}
        <div className="flex justify-center mb-12">
          <div className="glass p-1.5 rounded-full flex items-center gap-1 relative">
            {[
              { id: 'visualize', label: 'Visualize', icon: Eye },
              { id: 'analysis', label: 'Literature Analysis', icon: FileText },
              { id: 'library', label: 'Library', icon: Library },
              { id: 'soundtrack', label: 'Soundtrack', icon: Music },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={async () => {
                  setActiveTab(tab.id as any);
                  if (tab.id === 'soundtrack' && !soundtrack && passage.trim()) {
                    setSoundtrackLoading(true);
                    try {
                      const result = await generateSoundtrack(passage);
                      setSoundtrack(result);
                    } catch (err) {
                      console.error('Soundtrack generation failed:', err);
                    } finally {
                      setSoundtrackLoading(false);
                    }
                  }
                }}
                className={cn(
                  "px-6 py-3 rounded-full flex items-center gap-2 transition-all text-sm font-mono uppercase tracking-widest relative z-10",
                  activeTab === tab.id 
                    ? "text-black" 
                    : "text-white/60 hover:text-white"
                )}
              >
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-[#F97316] rounded-full"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <tab.icon className={cn("w-4 h-4 relative z-10", activeTab === tab.id ? "text-black" : "text-[#F97316]")} />
                <span className="relative z-10">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'visualize' && (
            <motion.div
              key="visualize"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid lg:grid-cols-3 gap-8 items-start"
            >
              {/* Input Section */}
              <section className="space-y-8">
                <div className="glass rounded-3xl p-8 space-y-6">
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-mono uppercase tracking-widest text-white/40">
                      <BookOpen className="w-4 h-4" />
                      Paste a Page
                    </label>
                    <textarea
                      value={passage}
                      onChange={(e) => setPassage(e.target.value)}
                      placeholder="Paste the page you're reading right now..."
                      className="w-full h-64 bg-black/40 border border-white/10 rounded-2xl p-6 text-xl font-serif leading-relaxed focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 transition-all resize-none placeholder:text-white/10 italic"
                    />
                  </div>

                  {/* Style Selection */}
                  <div className="space-y-4">
                    <label className="flex items-center gap-2 text-sm font-mono uppercase tracking-widest text-white/40">
                      <Palette className="w-4 h-4" />
                      Visual Style
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { id: 'live-action', label: 'Live Action' },
                        { id: 'pixar', label: 'Pixar' },
                        { id: 'watercolour', label: 'Watercolour' },
                        { id: 'anime', label: 'Anime' },
                      ].map((style) => (
                        <button
                          key={style.id}
                          onClick={() => setSelectedStyle(style.id)}
                          className={cn(
                            "py-3 rounded-xl border text-xs font-mono uppercase tracking-widest transition-all",
                            selectedStyle === style.id 
                              ? "bg-[#f27d26]/10 border-[#f27d26]/40 text-[#f27d26]" 
                              : "bg-white/5 border-white/10 text-white/40 hover:border-white/20"
                          )}
                        >
                          {style.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleVisualize}
                    disabled={loading || !passage.trim()}
                    className={cn(
                      "w-full py-5 rounded-2xl font-bold text-xl flex items-center justify-center gap-3 transition-all active:scale-[0.98]",
                      loading || !passage.trim() 
                        ? "bg-white/5 text-white/20 cursor-not-allowed" 
                        : "bg-[#f27d26] text-black hover:bg-[#ff8d3a] shadow-[0_0_40px_rgba(242,125,38,0.4)]"
                    )}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-6 h-6 animate-spin" />
                        Analyzing Page...
                      </>
                    ) : (
                      <>
                        <Eye className="w-6 h-6" />
                        Visualise this page
                        <ChevronRight className="w-6 h-6" />
                      </>
                    )}
                  </button>
                </div>
                {/* Character Sidebar */}
                {scene && scene.characters_present.length > 0 && (
                  <div className="glass rounded-3xl p-6 space-y-4">
                    <h3 className="text-xl font-serif italic text-white/80">Characters</h3>
                    <div className="space-y-2">
                      {scene.characters_present.map((char) => (
                        <button
                          key={char}
                          onClick={() => {
                            setSelectedCharacter(char);
                            handleGetInsights(char);
                          }}
                          className={cn(
                            "w-full text-left p-4 rounded-xl transition-all",
                            selectedCharacter === char
                              ? "bg-[#f27d26]/20 border border-[#f27d26]/40 text-[#f27d26]"
                              : "bg-white/5 hover:bg-white/10 text-white/60"
                          )}
                        >
                          {char}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Result Section */}
              <section className="min-h-[600px]">
                <AnimatePresence mode="wait">
                  {!scene && !loading ? (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-full flex flex-col items-center justify-center text-center p-12 glass rounded-3xl border-dashed border-white/10"
                    >
                      <BookOpen className="w-16 h-16 text-white/5 mb-6" />
                      <h2 className="text-2xl font-serif italic text-white/40 mb-2">Your story awaits...</h2>
                      <p className="text-sm text-white/20 max-w-xs">Paste a page to bring the characters and world to life.</p>
                    </motion.div>
                  ) : loading ? (
                    <motion.div
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-full flex flex-col items-center justify-center text-center p-12 glass rounded-3xl"
                    >
                      <div className="relative mb-8">
                        <div className="w-24 h-24 rounded-full border-4 border-[#f27d26]/20 border-t-[#f27d26] animate-spin" />
                        <Sparkles className="absolute inset-0 m-auto w-8 h-8 text-[#f27d26] animate-pulse" />
                      </div>
                      <h2 className="text-2xl font-serif italic mb-2">Imagining the world...</h2>
                      <p className="text-sm text-white/40 animate-pulse">Finding the perfect moment to show you.</p>
                      
                      {/* Fun Facts */}
                      {funFacts.length > 0 && (
                        <div className="mt-8 max-w-lg text-left glass p-6 rounded-2xl overflow-hidden">
                          <h3 className="text-lg font-serif italic mb-4 text-[#f27d26]">Did you know?</h3>
                          <div className="relative h-20">
                            <AnimatePresence mode="wait">
                              <motion.p
                                key={currentFactIndex}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="text-sm text-white/60 italic font-serif"
                              >
                                {funFacts[currentFactIndex]}
                              </motion.p>
                            </AnimatePresence>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="space-y-8"
                    >
                      {/* Video Preview Section */}
                      <div className="glass rounded-3xl overflow-hidden border-[#f27d26]/30 border shadow-[0_0_50px_rgba(242,125,38,0.1)]">
                        <div className="aspect-video bg-black relative flex items-center justify-center overflow-hidden">
                          <button 
                            onClick={handleVideoOverride}
                            className="absolute top-4 right-4 z-50 p-2 bg-black/60 hover:bg-black/80 rounded-lg border border-white/20 text-[10px] font-mono uppercase tracking-widest flex items-center gap-2 transition-all group"
                            title="Manually set video URL"
                          >
                            <Settings className="w-3 h-3 group-hover:rotate-90 transition-transform" />
                            Change Video URL
                          </button>
                          
                          {videoUrl || videoOverrides[isDemoMode ? DEMO_SESSIONS[currentDemoIndex].id : 'generated_video'] ? (
                            <div className="relative w-full h-full group">
                              <video 
                                key={videoOverrides[isDemoMode ? DEMO_SESSIONS[currentDemoIndex].id : 'generated_video'] || videoUrl}
                                src={videoOverrides[isDemoMode ? DEMO_SESSIONS[currentDemoIndex].id : 'generated_video'] || videoUrl} 
                                poster={(DEMO_SESSIONS[currentDemoIndex] as any).poster}
                                controls 
                                autoPlay 
                                loop 
                                playsInline
                                preload="auto"
                                crossOrigin="anonymous"
                                className="w-full h-full object-cover"
                                onPlay={() => audioRef.current?.play()}
                                onPause={() => audioRef.current?.pause()}
                                onVolumeChange={(e) => {
                                  if (audioRef.current) {
                                    audioRef.current.volume = (e.target as HTMLVideoElement).volume;
                                    audioRef.current.muted = (e.target as HTMLVideoElement).muted;
                                  }
                                }}
                              />
                              {audioUrl && (
                                <audio 
                                  ref={audioRef} 
                                  src={audioUrl} 
                                  loop 
                                  autoPlay
                                  onPlay={() => {
                                    // Ensure video and audio are somewhat synced
                                    const video = document.querySelector('video');
                                    if (video && Math.abs(video.currentTime - (audioRef.current?.currentTime || 0)) > 0.5) {
                                      if (audioRef.current) audioRef.current.currentTime = video.currentTime % (audioRef.current.duration || 1);
                                    }
                                  }}
                                />
                              )}
                              {scene?.subtitles && (
                                <div className="absolute bottom-16 left-0 right-0 flex justify-center pointer-events-none px-4">
                                  <motion.div 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="bg-black/60 backdrop-blur-md px-6 py-2 rounded-xl border border-white/10 max-w-[90%] text-center shadow-2xl"
                                  >
                                    <p className="text-white text-sm md:text-lg font-serif italic leading-tight">
                                      {scene.subtitles}
                                    </p>
                                  </motion.div>
                                </div>
                              )}
                            </div>
                          ) : videoLoading ? (
                            <div className="flex flex-col items-center gap-4 p-8 text-center">
                              <Loader2 className="w-12 h-12 text-[#f27d26] animate-spin" />
                              <div className="space-y-1">
                                <p className="text-xl font-serif italic">{pollingStatus}</p>
                                <p className="text-xs text-white/40">Magic takes a moment. Please stay with us.</p>
                                {factAudioUrl && (
                                  <audio 
                                    ref={factAudioRef} 
                                    src={factAudioUrl} 
                                    autoPlay 
                                    onEnded={() => setFactAudioUrl(null)}
                                  />
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-6 p-12 text-center">
                              <div className="w-24 h-24 rounded-full bg-[#f27d26]/10 flex items-center justify-center">
                                <Play className="w-12 h-12 text-[#f27d26]" />
                              </div>
                              <div className="space-y-2">
                                <h3 className="text-2xl font-serif italic">
                                  {selectedPOV ? `See through ${selectedPOV}'s eyes` : "Bring this scene to life"}
                                </h3>
                                <p className="text-sm text-white/40 max-w-xs">
                                  {selectedPOV 
                                    ? `Watch the scene unfold from ${selectedPOV}'s unique perspective.` 
                                    : `Watch a cinematic ${selectedStyle} window into this world.`}
                                </p>
                              </div>
                              <button
                                onClick={handleRenderVideo}
                                className="px-10 py-4 rounded-2xl bg-[#f27d26] text-black font-bold text-lg flex items-center gap-3 hover:bg-[#ff8d3a] transition-all shadow-lg"
                              >
                                <Sparkles className="w-5 h-5" />
                                {selectedPOV ? `Render ${selectedPOV}'s POV` : "Render Scene"}
                              </button>
                            </div>
                          )}

                          {videoError && (
                            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center">
                              <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
                              <p className="text-red-400 font-medium mb-6">{videoError}</p>
                              <button
                                onClick={handleRenderVideo}
                                className="px-6 py-2 rounded-lg border border-white/20 hover:bg-white/5 transition-colors flex items-center gap-2"
                              >
                                <Key className="w-4 h-4" />
                                Retry with Key
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Character Insights Panel */}
                      {selectedCharacter && (
                        <CharacterInsightsPanel 
                          characterName={selectedCharacter}
                          insights={characterInsights}
                          loading={insightsLoading}
                        />
                      )}

                      {/* Scene Description */}
                      <div className="glass rounded-3xl p-8 space-y-6">
                        <div className="space-y-2">
                          <h2 className="text-3xl font-serif italic text-[#f27d26]">{scene?.title}</h2>
                          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-white/30">
                            <Sparkles className="w-3 h-3" /> {scene?.atmosphere}
                          </div>
                        </div>
                        <p className="text-xl font-light leading-relaxed text-white/80 italic font-serif">
                          "{scene?.description}"
                        </p>
                      </div>

                      {/* POV Selection */}
                      <div className="space-y-4">
                        <h3 className="text-xs font-mono uppercase tracking-widest text-white/40 flex items-center gap-2 px-2">
                          <Eye className="w-4 h-4" /> Switch Perspective (POV)
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => {
                              if (originalPrompt && scene) {
                                setSelectedPOV(null);
                                setScene({ ...scene, video_prompt: originalPrompt });
                                setVideoUrl(null);
                              }
                            }}
                            className={cn(
                              "px-4 py-2 rounded-full border text-xs font-mono uppercase tracking-widest transition-all",
                              !selectedPOV 
                                ? "bg-white/10 border-white/20 text-[#f27d26]" 
                                : "bg-transparent border-white/5 text-white/40 hover:border-white/10"
                            )}
                          >
                            Default
                          </button>
                          {scene?.characters_present.map((name) => (
                            <button
                              key={name}
                              onClick={() => handleSwitchPOV(name)}
                              disabled={povLoading}
                              className={cn(
                                "px-4 py-2 rounded-full border text-xs font-mono uppercase tracking-widest transition-all flex items-center gap-2",
                                selectedPOV === name 
                                  ? "bg-[#f27d26]/10 border-[#f27d26]/30 text-[#f27d26]" 
                                  : "bg-transparent border-white/5 text-white/40 hover:border-white/10",
                                povLoading && selectedPOV === name && "opacity-50"
                              )}
                            >
                              {povLoading && selectedPOV === name && <Loader2 className="w-3 h-3 animate-spin" />}
                              {name}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Characters Section */}
                      <div className="space-y-4">
                        <h3 className="text-xs font-mono uppercase tracking-widest text-white/40 flex items-center gap-2 px-2">
                          <User className="w-4 h-4" /> Characters in this scene
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                          {scene?.characters_present.map((name) => (
                            <button
                              key={name}
                              onClick={() => handleSelectCharacter(name)}
                              className={cn(
                                "group p-4 rounded-2xl border transition-all text-left relative overflow-hidden",
                                selectedCharacter === name 
                                  ? "bg-[#f27d26] border-[#f27d26] text-black" 
                                  : "bg-white/5 border-white/10 text-white/60 hover:border-white/20 hover:text-white"
                              )}
                            >
                              <div className="relative z-10">
                                <p className="text-xs font-mono uppercase tracking-widest opacity-40 mb-1">Character</p>
                                <p className="font-serif italic text-lg">{name}</p>
                              </div>
                              <ChevronRight className={cn(
                                "absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 transition-transform",
                                selectedCharacter === name ? "translate-x-0" : "translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"
                              )} />
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          )}

          {activeTab === 'analysis' && (
            <motion.div
              key="analysis"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto space-y-12"
            >
              {!analysis ? (
                <div className="text-center py-20 glass rounded-3xl border-dashed border-white/10">
                  <FileText className="w-16 h-16 text-white/5 mx-auto mb-6" />
                  <h2 className="text-2xl font-serif italic text-white/40">No analysis yet...</h2>
                  <p className="text-sm text-white/20">Visualize a page first to unlock literary insights.</p>
                </div>
              ) : (
                <div className="space-y-12">
                  <header className="text-center">
                    <h2 className="text-4xl font-serif italic mb-4">Literary Analysis</h2>
                    <p className="text-white/40 font-light">Deep insights into the nuances of the passage.</p>
                  </header>

                  <div className="grid md:grid-cols-2 gap-8">
                    {/* Themes */}
                    <div className="glass rounded-3xl p-8 space-y-6">
                      <h3 className="text-xs font-mono uppercase tracking-widest text-[#f27d26] flex items-center gap-2">
                        <Layers className="w-4 h-4" /> Themes
                      </h3>
                      <div className="space-y-6">
                        {analysis.themes.map((theme, i) => (
                          <div key={i} className="space-y-2">
                            <h4 className="font-serif italic text-xl text-white/90">{theme.title}</h4>
                            <p className="text-sm text-white/50 leading-relaxed">{theme.explanation}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Symbolism */}
                    <div className="glass rounded-3xl p-8 space-y-6">
                      <h3 className="text-xs font-mono uppercase tracking-widest text-[#f27d26] flex items-center gap-2">
                        <Sparkles className="w-4 h-4" /> Symbolism
                      </h3>
                      <div className="space-y-6">
                        {analysis.symbolism.map((symbol, i) => (
                          <div key={i} className="space-y-2">
                            <h4 className="font-serif italic text-xl text-white/90">{symbol.item}</h4>
                            <p className="text-sm text-white/50 leading-relaxed">{symbol.meaning}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-8">
                    {/* Motifs */}
                    <div className="glass rounded-3xl p-8 space-y-4">
                      <h3 className="text-xs font-mono uppercase tracking-widest text-[#f27d26]">Motifs</h3>
                      <div className="flex flex-wrap gap-2">
                        {analysis.motifs.map((motif, i) => (
                          <span key={i} className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-white/60">
                            {motif}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Conflict */}
                    <div className="md:col-span-2 glass rounded-3xl p-8 space-y-4">
                      <h3 className="text-xs font-mono uppercase tracking-widest text-[#f27d26]">Conflict</h3>
                      <p className="text-lg font-serif italic text-white/80 leading-relaxed">
                        {analysis.conflict}
                      </p>
                    </div>
                  </div>

                  {/* Literary Choices */}
                  <div className="glass rounded-3xl p-8 space-y-4">
                    <h3 className="text-xs font-mono uppercase tracking-widest text-[#f27d26]">Literary Choices & Style</h3>
                    <p className="text-white/70 leading-relaxed font-light">
                      {analysis.literary_choices}
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'library' && (
            <motion.div
              key="library"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-5xl mx-auto"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 px-4">
                <div>
                  <h2 className="text-3xl font-serif italic">Your Library</h2>
                  <span className="text-xs font-mono uppercase tracking-widest text-white/20">{history.length} Saved Moments</span>
                </div>
                
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search your history..."
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 focus:outline-none focus:border-[#f27d26]/50 transition-colors text-sm"
                  />
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="text-center py-20 glass rounded-3xl border-dashed border-white/10">
                  <Clock className="w-16 h-16 text-white/5 mx-auto mb-6" />
                  <h2 className="text-2xl font-serif italic text-white/40">
                    {searchQuery ? "No matches found..." : "Your library is empty..."}
                  </h2>
                  <p className="text-sm text-white/20">
                    {searchQuery ? "Try a different search term." : "Start visualizing pages to build your collection."}
                  </p>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredHistory.map((item) => (
                    <motion.div
                      key={item.id}
                      layoutId={item.id}
                      onClick={() => handleLoadHistory(item)}
                      className="group glass rounded-3xl p-6 space-y-4 cursor-pointer hover:border-[#f27d26]/30 transition-all relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-white/20">
                          {new Date(item.timestamp).toLocaleDateString()}
                        </span>
                        <button 
                          onClick={(e) => handleDeleteHistory(e, item.id)}
                          className="p-2 rounded-lg hover:bg-red-500/10 text-white/10 hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-serif italic text-xl group-hover:text-[#f27d26] transition-colors line-clamp-1">{item.scene.title}</h3>
                        <p className="text-xs text-white/40 font-mono uppercase tracking-widest">{item.style}</p>
                      </div>
                      <p className="text-sm text-white/30 line-clamp-3 italic font-serif">
                        "{item.passage}"
                      </p>
                      <div className="pt-4 flex items-center justify-between border-t border-white/5">
                        <div className="flex -space-x-2">
                          {item.scene.characters_present.slice(0, 3).map((char, i) => (
                            <div key={i} className="w-6 h-6 rounded-full bg-white/10 border border-black flex items-center justify-center text-[8px] font-bold">
                              {char[0]}
                            </div>
                          ))}
                          {item.scene.characters_present.length > 3 && (
                            <div className="w-6 h-6 rounded-full bg-white/5 border border-black flex items-center justify-center text-[8px] text-white/40">
                              +{item.scene.characters_present.length - 3}
                            </div>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-white/20 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'soundtrack' && (
            <motion.div
              key="soundtrack"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-8"
            >
              {soundtrackLoading ? (
                <div className="flex flex-col items-center justify-center h-64">
                  <Loader2 className="w-12 h-12 text-[#f27d26] animate-spin mb-4" />
                  <p className="font-serif italic text-xl">Curating your soundtrack...</p>
                </div>
              ) : soundtrack ? (
                <Soundtrack playlists={soundtrack} />
              ) : (
                <div className="text-center p-12 glass rounded-3xl">
                  <Music className="w-16 h-16 text-white/5 mx-auto mb-6" />
                  <h2 className="text-2xl font-serif italic mb-2">No soundtrack yet</h2>
                  <p className="text-white/40">Paste a passage to generate a soundtrack.</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Character Detail Modal/Overlay */}
      <AnimatePresence>
        {selectedCharacter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-6xl h-[85vh] glass rounded-[2.5rem] overflow-hidden flex flex-col lg:flex-row border-[#f27d26]/20 border"
            >
              {/* Left Side: Portrait & Profile */}
              <div className="lg:w-2/5 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col">
                <div className="relative aspect-square lg:aspect-auto lg:flex-1 bg-black overflow-hidden">
                  {charPortrait ? (
                    <img src={charPortrait} alt={selectedCharacter} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-12 text-center gap-4">
                      <ImageIcon className="w-12 h-12 text-white/5" />
                      <p className="text-sm text-white/20 italic font-serif">Painting the portrait of {selectedCharacter}...</p>
                      <Loader2 className="w-6 h-6 text-[#f27d26] animate-spin" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-60" />
                  <div className="absolute bottom-8 left-8">
                    <h2 className="text-5xl font-serif font-bold italic text-glow">{selectedCharacter}</h2>
                    <p className="text-xs font-mono uppercase tracking-widest text-white/60 mt-2">Character Profile</p>
                  </div>
                  <button 
                    onClick={() => setSelectedCharacter(null)}
                    className="absolute top-6 right-6 p-3 rounded-full bg-black/40 border border-white/10 hover:bg-black/60 transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
                
                <div className="p-8 space-y-6 overflow-y-auto max-h-64 lg:max-h-none">
                  {charLoading ? (
                    <div className="space-y-4 animate-pulse">
                      <div className="h-4 bg-white/5 rounded w-3/4" />
                      <div className="h-4 bg-white/5 rounded w-1/2" />
                      <div className="h-4 bg-white/5 rounded w-2/3" />
                    </div>
                  ) : charProfile && (
                    <>
                      <div className="space-y-2">
                        <h4 className="text-[10px] font-mono uppercase tracking-widest text-[#f27d26]">Appearance</h4>
                        <p className="text-sm text-white/70 leading-relaxed italic font-serif">{charProfile.appearance}</p>
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-[10px] font-mono uppercase tracking-widest text-[#f27d26]">Clothing</h4>
                        <p className="text-sm text-white/70 leading-relaxed italic font-serif">{charProfile.clothing}</p>
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-[10px] font-mono uppercase tracking-widest text-[#f27d26]">Expression</h4>
                        <p className="text-sm text-white/70 leading-relaxed italic font-serif">{charProfile.expression}</p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Right Side: Chat */}
              <div className="flex-1 flex flex-col bg-black/20">
                <div className="p-6 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <h3 className="font-serif italic text-xl">Talk to {selectedCharacter}</h3>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-white/20">In-Character Chat</span>
                </div>

                <div className="flex-1 overflow-y-auto p-8 space-y-6 scroll-smooth">
                  {chatMessages.length === 0 && !charLoading && (
                    <div className="h-full flex flex-col items-center justify-center text-center opacity-20">
                      <MessageSquare className="w-12 h-12 mb-4" />
                      <p className="italic font-serif">Say hello to {selectedCharacter}...</p>
                    </div>
                  )}
                  {chatMessages.map((msg, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={cn(
                        "flex flex-col max-w-[85%]",
                        msg.role === 'user' ? "ml-auto items-end" : "items-start"
                      )}
                    >
                      <span className="text-[10px] font-mono uppercase tracking-widest text-white/20 mb-1">
                        {msg.role === 'user' ? 'You' : selectedCharacter}
                      </span>
                      <div className={cn(
                        "p-4 rounded-2xl text-sm leading-relaxed",
                        msg.role === 'user' 
                          ? "bg-[#f27d26] text-black font-medium" 
                          : "bg-white/5 border border-white/10 text-white/80 italic font-serif"
                      )}>
                        {msg.text}
                      </div>
                    </motion.div>
                  ))}
                  {chatLoading && (
                    <div className="flex flex-col items-start max-w-[85%]">
                      <span className="text-[10px] font-mono uppercase tracking-widest text-white/20 mb-1">{selectedCharacter} is thinking...</span>
                      <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
                        <Loader2 className="w-4 h-4 text-white/20 animate-spin" />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="p-6 border-t border-white/10">
                  <div className="relative">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                      placeholder={`Ask ${selectedCharacter} anything...`}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-6 pr-16 focus:outline-none focus:border-[#f27d26]/50 transition-colors italic font-serif"
                    />
                    <button
                      onClick={handleSendMessage}
                      disabled={!chatInput.trim() || chatLoading}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-3 rounded-xl bg-[#f27d26] text-black hover:bg-[#ff8d3a] transition-all disabled:opacity-20 disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="relative z-10 py-12 border-t border-white/5 text-center">
        <div className="flex items-center justify-center gap-6 mb-4">
          <BookOpen className="w-5 h-5 text-white/10" />
          <Sparkles className="w-5 h-5 text-white/10" />
          <User className="w-5 h-5 text-white/10" />
        </div>
        <p className="text-xs font-mono uppercase tracking-widest text-white/20">
          Book2Life &copy; 2024 &bull; A Reader's Companion
        </p>
      </footer>
    </div>
  );
}
