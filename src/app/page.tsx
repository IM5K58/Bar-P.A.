"use client";

import { useState, useEffect, useRef } from "react";
import AudioController from "./components/AudioController";

const INITIAL_RESPONSE = "어서오십시오. 퓽알바에 오신 것을 환영합니다.\n오늘 밤, 어떤 칵테일로 준비해 드릴까요?";

const RANDOM_THIRD_CHOICES = [
  "오는 길에 뱀이 죽어 있더군.",
  "오늘 밤은 유독 달빛이 쓸쓸하군.",
  "바텐더, 자네가 가장 사랑하는 술은 무엇인가?",
  "이 잔이 비워지면 내 고민도 사라지겠나?",
  "오는 길에 장미꽃 한 송이가 떨어져 있더군.",
  "바텐더, 슬픔을 잊게 만드는 마법의 묘약이 있나?",
  "창밖의 빗소리가 제법 중후하게 들리는군.",
  "오늘따라 바의 공기가 무겁게 가라앉아 있네.",
  "바텐더, 인생의 맛은 어떤 칵테일과 닮았나?",
  "별들이 소리 없이 우는 밤이로군.",
  "바텐더, 고독을 달래줄 묵직한 조언이 필요하네.",
  "오늘 밤은 자네의 피아노 소리가 들리지 않는군."
];

const getInitialChoices = (): string[] => {
  if (typeof window === "undefined") {
    return [
      "오늘의 칵테일 한잔, 말아주겠나?",
      "오늘 정말 힘든 하루였군. 퓽스턴, 자넨 어땠나?",
      RANDOM_THIRD_CHOICES[0]
    ];
  }
  const randomIndex = Math.floor(Math.random() * RANDOM_THIRD_CHOICES.length);
  return [
    "오늘의 칵테일 한잔, 말아주겠나?",
    "오늘 정말 힘든 하루였군. 퓽스턴, 자넨 어땠나?",
    RANDOM_THIRD_CHOICES[randomIndex]
  ];
};

interface ChatMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

export default function Home() {
  const [phase, setPhase] = useState<"outside" | "walking" | "transition" | "inside" | "heading_home" | "home" | "heading_smoking" | "smoking">("outside");
  const [homeMonologueIdx, setHomeMonologueIdx] = useState(0);
  const [dynamicMonologues, setDynamicMonologues] = useState<string[]>([]);
  const [sleepPhrase, setSleepPhrase] = useState("오늘 밤을 차분히 정리하고 잠에 든다.");
  const [isReflecting, setIsReflecting] = useState(false);
  
  // 흡연 및 라이터 기믹 상태
  const [hasLighter, setHasLighter] = useState(false);
  const [cigaretteAmount, setCigaretteAmount] = useState(100);
  const [smokingState, setSmokingState] = useState<"idle" | "lighting" | "inhaling">("idle");
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isLit, setIsLit] = useState(false);
  const [smokingThoughtsIdx, setSmokingThoughtsIdx] = useState(0);
  const [smokingMonologues, setSmokingMonologues] = useState<string[]>([]);
  const [isMonologueLoading, setIsMonologueLoading] = useState(false);
  const [showExhaleSmoke, setShowExhaleSmoke] = useState(false);
  const [isCoughing, setIsCoughing] = useState(false);
  
  const HOME_MONOLOGUES = [
    "딸깍. 무거운 현관문을 닫자, 고요한 정적이 흘러온다.",
    "방 안의 스탠드를 켜니, 오늘 밤 나눈 퓽스턴과의 대화가 온기처럼 스며든다.",
    "들이킨 칵테일의 여운이 가슴 깊은 곳에서 조용히 노을을 그린다.",
    "복잡하던 마음도, 오늘 밤만큼은 이 방 안에서 편안히 가라앉는다.",
    "지친 몸을 뉘이고 눈을 감으며, 오늘 밤의 문을 따뜻하게 닫는다..."
  ];

  const [showChoices, setShowChoices] = useState(false);
  const [dialogueKey, setDialogueKey] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // 대화 및 선택지 상태 관리
  const [bartenderResponse, setBartenderResponse] = useState<string>(INITIAL_RESPONSE);
  const [choices, setChoices] = useState<string[]>([]);
  const [currentPose, setCurrentPose] = useState<"idle" | "shaking" | "wiping" | "crossarms" | "gesture" | "offering" | "pouring" | "bow">("idle");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      role: "model",
      parts: [{ text: INITIAL_RESPONSE }]
    }
  ]);

  // 칵테일 매칭 및 실시간 서빙 연출용 상태 변수
  const [cocktailInfo, setCocktailInfo] = useState<{
    name: string;
    image: string;
    recipe: string;
    ingredients: string[];
    alcoholic?: string;
  } | null>(null);
  const [cocktailMeaning, setCocktailMeaning] = useState<string>("");
  const [showTable, setShowTable] = useState<boolean>(false);
  const [visibleIngredients, setVisibleIngredients] = useState<number[]>([]);
  const [showCocktailModal, setShowCocktailModal] = useState<boolean>(false);

  // 자유 입력 및 감상평 입력 관련 상태
  const [customInput, setCustomInput] = useState<string>("");
  const [isReviewPhase, setIsReviewPhase] = useState<boolean>(false);

  // 취기 및 만취 상태 추가
  const [drunkLevel, setDrunkLevel] = useState<number>(0);
  const [isPassedOut, setIsPassedOut] = useState<boolean>(false);
  const [showDrunkGuide, setShowDrunkGuide] = useState<boolean>(false);

  const audioControllerRef = useRef<AudioController | null>(null);
  const pendingGoSmokingRef = useRef<boolean>(false);
  const pendingGoHomeRef = useRef<boolean>(false);

  // Lazy initialize AudioController and choices on client side
  useEffect(() => {
    audioControllerRef.current = new AudioController();
    setChoices(getInitialChoices());
  }, []);

  // 바 내부 입장 후 대사 출력 시간(약 4초) 뒤 선택지 노출
  useEffect(() => {
    if (phase === "inside") {
      const timer = setTimeout(() => {
        setShowChoices(true);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [phase]);

  // 스페이스바를 누르고 있는 기믹 감지 (흡연 시퀀스 전용)
  useEffect(() => {
    if (phase !== "smoking" || !hasLighter) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (isCoughing) return; // 기침 중일 때는 상호작용 차단
        setIsSpacePressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        setIsSpacePressed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [phase, hasLighter, isCoughing]);

  // 스페이스바를 떼었을 때 담배 연기 분사 (exhale) 연출
  const wasSpacePressedRef = useRef(false);
  useEffect(() => {
    if (phase !== "smoking" || !isLit) return;

    if (isSpacePressed) {
      if (!isCoughing) {
        wasSpacePressedRef.current = true;
      }
      setShowExhaleSmoke(false); // 스페이스바를 다시 누르면 이전 연기 연출을 초기화
    } else {
      if (wasSpacePressedRef.current) {
        setShowExhaleSmoke(true);
        wasSpacePressedRef.current = false;

        // 확률 판정: 10% 기침, 50% 베이프 흡입음
        const rand = Math.random();
        if (rand < 0.1) {
          setIsCoughing(true);
          setIsSpacePressed(false); // 기침 시작 시 강제로 누름 해제
          if (audioControllerRef.current) {
            audioControllerRef.current.playCoughing();
          }
          setTimeout(() => {
            setIsCoughing(false);
          }, 3000); // 3초 기침 상호작용 차단
        } else if (rand >= 0.1 && rand < 0.6) {
          if (audioControllerRef.current) {
            audioControllerRef.current.playVapeInhale();
          }
        }
        
        const timer = setTimeout(() => {
          setShowExhaleSmoke(false);
        }, 2000); // 2.0초 동안 연기 애니메이션 노출 (2번 분사 기준)
        return () => clearTimeout(timer);
      }
    }
  }, [isSpacePressed, isLit, phase, isCoughing]);

  // 흡연 인터랙션 처리 (스페이스바 입력 시 타오름 및 소모)
  useEffect(() => {
    if (phase !== "smoking" || !hasLighter || cigaretteAmount <= 0) {
      setSmokingState("idle");
      return;
    }

    if (!isSpacePressed) {
      setSmokingState("idle");
      return;
    }

    // 아직 불이 붙지 않은 경우 라이터로 붙이는 모션 연출 (1초 대기)
    if (!isLit) {
      setSmokingState("lighting");
      if (audioControllerRef.current) {
        audioControllerRef.current.playLighter();
      }
      const timer = setTimeout(() => {
        setIsLit(true);
        setSmokingState("inhaling");
      }, 1000);
      return () => {
        clearTimeout(timer);
      };
    }

    // 불이 붙은 이후: 스페이스바 홀드 시 0.1초마다 1.0%씩 담배 소모
    setSmokingState("inhaling");
    const interval = setInterval(() => {
      setCigaretteAmount((prev) => {
        const next = Math.max(0, prev - 1.0);
        if (next <= 0) {
          setSmokingState("idle");
        }
        return next;
      });
    }, 100);

    return () => {
      clearInterval(interval);
    };
  }, [phase, hasLighter, isSpacePressed, isLit, cigaretteAmount]);

  // 담배를 끝까지 다 피우면 취기가 30% 즉시 감소
  useEffect(() => {
    if (phase === "smoking" && cigaretteAmount <= 0 && isLit) {
      setDrunkLevel((prev) => Math.max(0, prev - 30));
    }
  }, [phase, cigaretteAmount, isLit]);

  // 흡연 독백 자동 롤러 타이머 (5초 간격)
  useEffect(() => {
    if (phase !== "smoking" || smokingMonologues.length === 0 || cigaretteAmount <= 0) return;

    const interval = setInterval(() => {
      setSmokingThoughtsIdx((prev) => {
        if (prev < smokingMonologues.length - 1) {
          return prev + 1;
        }
        return 0; // 루프
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [phase, smokingMonologues, cigaretteAmount]);

  const handleChoice = async (choiceText: string) => {
    if (isLoading) return;
    
    setIsLoading(true);
    setIsGenerating(true);
    setCurrentPose("wiping"); // 로딩 중에는 컵 닦는 모션을 먼저 수행
    setShowChoices(false);
    setErrorMessage(null);

    // 1. 유저의 입력을 대화 히스토리에 추가
    const userTurn: ChatMessage = {
      role: "user",
      parts: [{ text: choiceText }]
    };
    const updatedHistory = [...chatHistory, userTurn];
    setChatHistory(updatedHistory);

    try {
      // 2. 백엔드 Route Handler 호출
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ history: updatedHistory }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "대화 요청에 실패했습니다.");
      }

      const data = await response.json();

      if (data.shouldGoSmoking) {
        pendingGoSmokingRef.current = true;
      }
      if (data.shouldGoHome) {
        pendingGoHomeRef.current = true;
      }

      // 3. 응답 값 반영 및 대화 히스토리 업데이트
      setBartenderResponse(data.response);
      setChoices(data.choices || []);
      setCurrentPose(data.pose || "idle"); // 새로 전달받은 포즈 반영
      
      const modelTurn: ChatMessage = {
        role: "model",
        parts: [{ text: data.response }]
      };
      setChatHistory([...updatedHistory, modelTurn]);

      // API 생성이 끝났으므로 로딩 텍스트를 내리기 위해 false 처리
      setIsGenerating(false);

      // 4. 타이핑 애니메이션 재트리거를 위한 키 변경
      setDialogueKey((prev) => prev + 1);

      // 5. 대사가 다 쳐지는 시간을 대략적으로 계산하여 선택지 노출 지연 조절 (글자당 25ms + 0.5초 여유)
      const typingDuration = Math.max(2500, data.response.length * 25 + 500);
      setTimeout(() => {
        setIsLoading(false);

        // 0. 만약 담배를 피우러 나갈 예정이라면 바로 흡연 연출로 연결
        if (pendingGoSmokingRef.current) {
          pendingGoSmokingRef.current = false;
          handleGoSmoking();
        }
        // 만약 귀가할 예정이라면 귀가 시퀀스로 연결
        else if (pendingGoHomeRef.current) {
          pendingGoHomeRef.current = false;
          handleGoHome();
        }
        // 만약 칵테일 제공 단계에 도달했고 현재 맛 감상평 단계가 아니라면 테이블 렌더링 및 재료 순차 출현 애니메이션 시작
        else if (data.isCocktailReady && data.cocktailInfo && !isReviewPhase) {
          setCocktailInfo(data.cocktailInfo);
          setCocktailMeaning(data.meaning || "내일의 은은한 온기");
          setShowTable(true);
          setVisibleIngredients([]);

          const ingredientsCount = data.cocktailInfo.ingredients.length;
          let currentIdx = 0;

          const interval = setInterval(() => {
            if (currentIdx < ingredientsCount) {
              // React 18 배칭 환경에서 updater 호출 시점에는 currentIdx가 이미 ++된 상태이므로,
              // 반드시 const로 캡쳐한 뒤에 setState 큐에 넣어야 함.
              const idx = currentIdx++;
              setVisibleIngredients((prev) => [...prev, idx]);
            } else {
              clearInterval(interval);
              // 모든 재료 카드가 완전히 나온 후 1.5초 후 최종 칵테일 카드 모달 실행
              setTimeout(() => {
                setShowCocktailModal(true);
              }, 1500);
            }
          }, 1000);
        } else {
          // 일반 대화 중이면 종전처럼 우측 선택지 패널 오픈
          setShowChoices(true);
        }
      }, typingDuration);

    } catch (err: any) {
      console.error("Chat Error:", err);
      setIsGenerating(false);
      setCurrentPose("idle");
      setErrorMessage("아 갑자기 저혈당 쇼크가 오는 것 같습니다.. 잠시만 기다려주십시오..");
      
      // 에러 시 재시도 할 수 있는 예비 선택지 제공
      setChoices(["알겠네. 진정되면 다시 말해주게."]);
      setIsLoading(false);
      setShowChoices(true);
    }
  };

  const handleRetry = async () => {
    if (isLoading) return;
    
    setIsLoading(true);
    setIsGenerating(true);
    setCurrentPose("wiping"); // 로딩 중에는 잔을 닦으며 대기
    setShowChoices(false);
    setErrorMessage(null);

    try {
      // 1. 현재 대화 히스토리(실패했던 유저 턴 포함) 그대로 다시 API 요청
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ history: chatHistory }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "대화 요청에 실패했습니다.");
      }

      const data = await response.json();

      if (data.shouldGoSmoking) {
        pendingGoSmokingRef.current = true;
      }
      if (data.shouldGoHome) {
        pendingGoHomeRef.current = true;
      }

      // 2. 응답 데이터 업데이트 및 모델 턴 추가
      setBartenderResponse(data.response);
      setChoices(data.choices || []);
      setCurrentPose(data.pose || "idle");
      
      const modelTurn: ChatMessage = {
        role: "model",
        parts: [{ text: data.response }]
      };
      setChatHistory([...chatHistory, modelTurn]);

      setIsGenerating(false);
      setDialogueKey((prev) => prev + 1);

      // 3. 타이핑 연출 지연 후 상태 트리거
      const typingDuration = Math.max(2500, data.response.length * 25 + 500);
      setTimeout(() => {
        setIsLoading(false);
        // 0. 만약 담배를 피우러 나갈 예정이라면 바로 흡연 연출로 연결
        if (pendingGoSmokingRef.current) {
          pendingGoSmokingRef.current = false;
          handleGoSmoking();
        }
        // 만약 귀가할 예정이라면 귀가 시퀀스로 연결
        else if (pendingGoHomeRef.current) {
          pendingGoHomeRef.current = false;
          handleGoHome();
        }
        else if (data.isCocktailReady && data.cocktailInfo && !isReviewPhase) {
          setCocktailInfo(data.cocktailInfo);
          setCocktailMeaning(data.meaning || "내일의 은은한 온기");
          setShowTable(true);
          setVisibleIngredients([]);

          const ingredientsCount = data.cocktailInfo.ingredients.length;
          let currentIdx = 0;

          const interval = setInterval(() => {
            if (currentIdx < ingredientsCount) {
              const idx = currentIdx++;
              setVisibleIngredients((prev) => [...prev, idx]);
            } else {
              clearInterval(interval);
              setTimeout(() => {
                setShowCocktailModal(true);
              }, 1500);
            }
          }, 1000);
        } else {
          setShowChoices(true);
        }
      }, typingDuration);

    } catch (err: any) {
      console.error("Chat Retry Error:", err);
      setIsGenerating(false);
      setCurrentPose("idle");
      setErrorMessage("아 갑자기 저혈당 쇼크가 오는 것 같습니다.. 잠시만 기다려주십시오..");
      
      // 다시 한 번 재시도할 수 있는 예비 선택지 지속 노출
      setChoices(["알겠네. 진정되면 다시 말해주게."]);
      setIsLoading(false);
      setShowChoices(true);
    }
  };

  const handleGoHome = async () => {
    if (audioControllerRef.current) {
      audioControllerRef.current.stopBGM();
      audioControllerRef.current.stopSmokingBGM();
    }
    setIsPassedOut(false);
    setPhase("heading_home");
    setHomeMonologueIdx(0);
    setIsReflecting(true);
    setDynamicMonologues([]);

    // 1. API 호출 프로미스
    const fetchReflection = async () => {
      try {
        const response = await fetch("/api/reflect", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ history: chatHistory }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data.monologues && Array.isArray(data.monologues)) {
            return data;
          }
        }
      } catch (err) {
        console.error("Failed to fetch reflection:", err);
      }
      return null;
    };

    // 2. 최소 3.5초 대기 프로미스
    const delay = new Promise((resolve) => setTimeout(resolve, 3500));

    // 두 작업을 병렬로 수행하여 모두 끝날 때까지 대기
    const [reflectionResult] = await Promise.all([fetchReflection(), delay]);

    if (reflectionResult) {
      setDynamicMonologues(reflectionResult.monologues);
      setSleepPhrase(reflectionResult.sleepPhrase || "오늘 밤을 차분히 정리하고 잠에 든다.");
    } else {
      setSleepPhrase("오늘 밤을 차분히 정리하고 잠에 든다.");
    }
    setIsReflecting(false);
    setPhase("home");
    
    // 집 화면 로드가 완전히 끝난 시점에 수면 BGM 재생
    if (audioControllerRef.current) {
      audioControllerRef.current.playHomeBGM();
    }
  };

  const handleGoSmoking = async () => {
    if (audioControllerRef.current) {
      audioControllerRef.current.playDoorOpen(); // 나갈 때도 문여는 효과음 재생
      audioControllerRef.current.stopBGM();      // 나갔으니 BGM 중지
    }
    setIsPassedOut(false);
    setPhase("heading_smoking");
    setSmokingThoughtsIdx(0);
    setCigaretteAmount(100);
    setIsLit(false);
    setSmokingState("idle");

    // 3초 뒤에 바로 흡연 화면으로 전환 (API 로딩 상태와 상관없이 전환)
    setTimeout(() => {
      setPhase("smoking");
      if (audioControllerRef.current) {
        audioControllerRef.current.playSmokingBGM(); // 화면 로딩이 완료된 시점에 야외 BGM 시작
      }
    }, 3000);

    // AI 독백 로드는 백그라운드(비동기)로 수행하여 화면 전환이 블로킹되지 않도록 함
    setIsMonologueLoading(true);
    try {
      const response = await fetch("/api/smoke-monologue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ history: chatHistory }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.monologues && Array.isArray(data.monologues)) {
          setSmokingMonologues(data.monologues);
        }
      } else {
        throw new Error("Failed to fetch monologues");
      }
    } catch (err) {
      console.error("Failed to load smoking monologues:", err);
      // fallback
      setSmokingMonologues([
        "바깥바람이 제법 차갑다. 담배 한 개비에 불을 붙인다.",
        "빨갛게 피어오르는 담배 연기가 밤하늘의 어둠 속으로 은은히 흩어진다.",
        "차가운 밤공기를 들이마시니, 조금 전 마신 술기운이 기분 좋게 요동친다.",
        "멀리서 들려오는 밤거리의 소음 속에서, 잠시 혼자만의 깊은 생각에 잠겨본다.",
        "타들어 간 담배꽁초를 비벼 끄고, 다시 따뜻한 퓽알바의 문을 바라본다."
      ]);
    } finally {
      setIsMonologueLoading(false);
    }
  };

  const handleBorrowLighter = (userText: string) => {
    setIsLoading(true);
    setIsGenerating(true);
    setCurrentPose("idle"); // 라이터 빌려줄 때는 기본 자세로 응대
    setShowChoices(false);

    const userTurn: ChatMessage = {
      role: "user",
      parts: [{ text: userText }]
    };
    const updatedHistory = [...chatHistory, userTurn];
    setChatHistory(updatedHistory);

    setTimeout(() => {
      setHasLighter(true);
      setBartenderResponse("아, 마침 라이터가 여기 있습니다. 바깥바람이 찬데, 유용하게 쓰시고 돌려주십시오.");
      
      const modelTurn: ChatMessage = {
        role: "model",
        parts: [{ text: "아, 마침 라이터가 여기 있습니다. 바깥바람이 찬데, 유용하게 쓰시고 돌려주십시오." }]
      };
      setChatHistory([...updatedHistory, modelTurn]);
      setIsGenerating(false);
      setDialogueKey((prev) => prev + 1);
      setIsLoading(false);

      // 라이터를 획득했으므로 바깥에 나갈 수 있는 선택지를 다시 열어줍니다.
      setChoices(["바깥바람을 쐬러 잠시 나선다.", "계속해서 이야기를 나눈다."]);
      setShowChoices(true);
    }, 2000);
  };

  const handleReturnToBar = () => {
    setIsCoughing(false);
    if (audioControllerRef.current) {
      audioControllerRef.current.playDoorOpen(); // 들어갈 때도 문여는 효과음
      audioControllerRef.current.stopSmokingBGM(); // 야외 BGM 중지
      audioControllerRef.current.stopCoughing(); // 기침 효과음 중지
    }
    setPhase("transition");

    setTimeout(() => {
      setPhase("inside");
      if (audioControllerRef.current) {
        audioControllerRef.current.playBGM(); // 다시 BGM 재생
      }

      // 복귀 시 퓽스턴의 대사와 선택지 강제 교체 및 대화 히스토리 쇄신
      setBartenderResponse("오셨군요, 밤공기는 차지 않으셨는지요.");
      setChoices([
        "바람이 꽤 차더군.",
        "덕분에 머리가 아주 맑아졌네.",
        "마시던 잔을 마저 비워야겠군."
      ]);
      setChatHistory([
        {
          role: "model",
          parts: [{ text: "오셨군요, 밤공기는 차지 않으셨는지요." }]
        }
      ]);
      setDialogueKey((prev) => prev + 1);

      // 라이터 없이 돌아왔을 경우 50% 확률로 라이터 빌리기 선택지 주입
      if (!hasLighter) {
        const roll = Math.random() < 0.5;
        if (roll) {
          setChoices((prev) => {
            if (prev.includes("바텐더, 혹시 라이터를 빌려줄 수 있나?")) return prev;
            return ["바텐더, 혹시 라이터를 빌려줄 수 있나?", ...prev];
          });
        }
      }
    }, 2000);
  };

  const handleReset = () => {
    // 바에서 나갈 때 BGM 정지
    if (audioControllerRef.current) {
      audioControllerRef.current.stopBGM();
      audioControllerRef.current.stopSmokingBGM();
      audioControllerRef.current.stopHomeBGM(); // 집 수면 BGM도 정지
    }

    // 대화 초기화 및 상태 전체 리셋
    setBartenderResponse(INITIAL_RESPONSE);
    setChoices(getInitialChoices());
    setCurrentPose("idle");
    setCocktailInfo(null);
    setCocktailMeaning("");
    setShowTable(false);
    setVisibleIngredients([]);
    setShowCocktailModal(false);
    setIsReviewPhase(false);
    setCustomInput("");
    setDrunkLevel(0); // 취함 수치 리셋
    setIsPassedOut(false); // 만취 오버레이 리셋
    setShowDrunkGuide(false); // 가이드 모달 리셋
    setHasLighter(false); // 라이터 소지 상태 초기화
    setPhase("outside"); // 밖으로 복귀
    setChatHistory([
      {
        role: "model",
        parts: [{ text: INITIAL_RESPONSE }]
      }
    ]);
    setDialogueKey((prev) => prev + 1);
    setErrorMessage(null);
    setSleepPhrase("오늘 밤을 차분히 정리하고 잠에 든다.");
  };

  const handleDrink = () => {
    // 칵테일 마시기 효과음 재생 (캐시 꼬임으로 인한 playDrinking 누락 방지 예외 처리 적용)
    if (audioControllerRef.current && typeof audioControllerRef.current.playDrinking === "function") {
      audioControllerRef.current.playDrinking();
    } else {
      try {
        const fallbackAudio = new Audio("/drinking.mp3");
        fallbackAudio.volume = 0.8;
        fallbackAudio.play().catch((err) => console.warn("Fallback drinking audio failed:", err));
      } catch (err) {
        console.warn("Fallback audio context error:", err);
      }
    }

    // 모달 및 테이블 상태 소거
    setShowCocktailModal(false);
    setShowTable(false);
    setVisibleIngredients([]);
    setIsReviewPhase(true); // 맛 감상평 피드백 단계 진입

    // 퓽스턴의 대사를 "맛은 어떠셨는지요?"로 고정 및 타이핑 애니메이션 재트리거
    setBartenderResponse("맛은 어떠셨는지요?");
    setDialogueKey((prev) => prev + 1);

    // 알코올 도수 판별에 따른 취기 상승 계산
    const rawAlcoholic = cocktailInfo?.alcoholic || "Alcoholic";
    const isAlcoholic = !rawAlcoholic.toLowerCase().includes("non");
    const increment = isAlcoholic ? 30 : 5;

    setDrunkLevel((prev) => {
      const nextLevel = Math.min(100, prev + increment);
      if (nextLevel >= 100) {
        setTimeout(() => {
          setIsPassedOut(true);
        }, 3500); // 퓽스턴의 화답을 읽은 후 암전되도록 3.5초 딜레이
      }
      return nextLevel;
    });
    
    // "칵테일을 천천히 들이켜본다."를 가상 유저 선택지로 전달하여 퓽스턴의 리액션 유도
    handleChoice("칵테일을 천천히 들이켜본다.");
  };

  const handleCustomInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim() || isLoading) return;

    const textToSend = customInput.trim();
    setCustomInput("");

    // 라이터 빌려달라는 문구 검출 및 가로채기
    const lighterKeywords = ["라이터", "불", "라이타", "lighter", "fire"];
    const asksForLighter = lighterKeywords.some(kw => textToSend.toLowerCase().includes(kw));

    if (asksForLighter && !hasLighter) {
      handleBorrowLighter(textToSend);
      return;
    }

    // 감상평 피드백을 보낸 경우
    if (isReviewPhase) {
      setIsReviewPhase(false);

      // 취함 키워드 매칭 감지
      const drunkKeywords = ["취하", "독하", "도수", "크으", "원샷", "알코올", "술맛"];
      const hasKeyword = drunkKeywords.some((kw) => textToSend.includes(kw));

      if (hasKeyword) {
        setDrunkLevel((prev) => {
          const nextLevel = Math.min(100, prev + 10);
          if (nextLevel >= 100) {
            setTimeout(() => {
              setIsPassedOut(true);
            }, 3500);
          }
          return nextLevel;
        });
      }
    }

    handleChoice(textToSend);
  };

  const handleEnter = () => {
    if (phase !== "outside" || !audioControllerRef.current) return;

    setPhase("walking");
    const audio = audioControllerRef.current;

    // 1. 발걸음 소리 음원 재생 시작
    audio.playFootsteps();

    // 2. 3.5초 동안 걸어가는 연출(외부 화면 줌인)을 준 뒤 문 열기로 전환
    setTimeout(() => {
      // 발걸음 소리 멈춤 (페이드 아웃)
      audio.stopFootsteps();

      // 문여는 소리 재생
      audio.playDoorOpen();
      setPhase("transition");

      // 3. 암전 상태 2초 유지 후 바 내부 진입
      setTimeout(() => {
        setPhase("inside");
        audio.playBGM();
      }, 2000);
    }, 3500);
  };

  const isFirstDialogue = chatHistory.length === 1;

  return (
    <main className="app-container">
      {/* 1. 바 외부 화면 (Inside 진입 전까지만 마운트 혹은 렌더링 상태 관리) */}
      <div 
        className={`outside-view ${
          phase === "walking" || phase === "transition" ? "zoomed" : ""
        }`}
        style={{
          display: (phase === "outside" || phase === "walking") ? "flex" : "none"
        }}
      >
        <div className="outside-header">
          <p className="outside-subtitle">The Secret Lounge</p>
          <h1 className="outside-title">Bar P.A.</h1>
        </div>

        {phase === "outside" && (
          <button className="btn-enter" onClick={handleEnter}>
            입장하기
          </button>
        )}
      </div>

      {/* 2. 어두운 오버레이 전환 화면 */}
      <div className={`transition-overlay ${phase === "transition" ? "active" : ""}`}>
        <p className="transition-text">문을 열고 안으로 들어갑니다...</p>
      </div>

      {/* 3. 바 내부 화면 */}
      <div className={`inside-view ${phase === "inside" ? "active" : ""} ${
        drunkLevel >= 90 ? "drunk-level-90" :
        drunkLevel >= 60 ? "drunk-level-60" :
        drunkLevel >= 30 ? "drunk-level-30" : ""
      }`}>
        {/* 30% 이상 시 은은하게 번지는 퍼플/핑크 네온 비네팅 */}
        <div className="drunk-overlay-vignette" />

        <div className="bartender-container">
          {/* 바텐더 대사 말풍선 */}
          <div className="dialogue-bubble">
            <span className="dialogue-speaker">바텐더 퓽스턴</span>
            <p className="dialogue-text notranslate" key={dialogueKey} translate="no">
              {phase === "inside" && (
                <>
                  {errorMessage ? (
                    <span className="error-text" style={{ color: "#ff5555", display: "block", fontSize: "1rem" }}>
                      {errorMessage}
                    </span>
                  ) : isGenerating ? (
                    <span className="loading-text" style={{
                      color: "var(--neon-gold)",
                      fontStyle: "italic",
                      opacity: 0.8,
                      animation: "pulse-text 1.5s infinite alternate"
                    }}>
                      퓽스턴이 컵을 어루만지며 생각에 잠겼습니다...
                    </span>
                  ) : (
                    bartenderResponse.split("").map((char, idx) => {
                      if (char === "\n") {
                        return <br key={`br-${idx}`} />;
                      }
                      return (
                        <span 
                          key={`c-${idx}`} 
                          className={isFirstDialogue ? "animated-char" : "animated-char-fast"} 
                          style={{ "--char-index": idx } as React.CSSProperties}
                        >
                          {char === " " ? "\u00A0" : char}
                        </span>
                      );
                    })
                  )}
                </>
              )}
            </p>
          </div>

          {/* 바텐더 캐릭터 이미지 스프라이트 */}
          <div className="bartender-sprite-wrapper">
            {/* 바텐더 이미지 (포즈별 이미지 동적 맵핑 및 캐시 버스팅) */}
            <img
              src={
                currentPose === "shaking" ? `/cocktail shaking.png?v=${currentPose}` :
                currentPose === "wiping" ? `/cocktail wiping.png?v=${currentPose}` :
                currentPose === "crossarms" ? `/cocktail crossarms.png?v=${currentPose}` :
                currentPose === "gesture" ? `/cocktail gesture.png?v=${currentPose}` :
                currentPose === "offering" ? `/cocktail offering.png?v=${currentPose}` :
                currentPose === "pouring" ? `/cocktail pouring.png?v=${currentPose}_v2` :
                currentPose === "bow" ? `/cocktail bow.png?v=${currentPose}` :
                `/cocktail idle.png?v=${currentPose}`
              }
              alt="바텐더 퓽알"
              width={380}
              height={380}
              className="bartender-image"
            />
          </div>
        </div>

        {/* 화면 우측 선택지 패널 */}
        {phase === "inside" && (
          <div className={`choices-container notranslate ${showChoices ? "active" : ""}`} translate="no">
            {!isLoading && (
              <>
                {isReviewPhase ? (
                  /* 감상평 입력 모드 */
                  <div className="review-input-section">
                    <div style={{
                      color: "var(--neon-gold)",
                      fontFamily: "var(--font-serif)",
                      fontSize: "0.95rem",
                      marginBottom: "0.8rem",
                      fontStyle: "italic",
                      letterSpacing: "0.05em",
                      textShadow: "0 2px 4px rgba(0,0,0,0.8)"
                    }}>
                      * 퓽스턴에게 칵테일의 맛 소감이나 오늘 밤의 느낌을 적어 건네주십시오.
                    </div>
                    <form onSubmit={handleCustomInputSubmit} className="custom-input-form">
                      <input
                        type="text"
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="맛이 어떠한가? 감상을 적어 건네게..."
                        className="custom-input-field"
                      />
                      <button type="submit" className="custom-input-btn">전송</button>
                    </form>
                  </div>
                ) : (
                  /* 일반 대화 모드 (기존 선택지 + 자유 입력창) */
                  <>
                    {choices && Array.isArray(choices) && choices.map((choiceText, index) => {
                      // 재시도 등의 상황 처리
                      if (choiceText === "알겠네. 진정되면 다시 말해주게.") {
                        return (
                          <button key={`c-${index}`} className="choice-card" onClick={handleRetry} style={{ borderLeftColor: "var(--neon-gold)" }}>
                            <span className="choice-num">{index === 0 ? "I" : index === 1 ? "II" : "III"}.</span> {choiceText}
                          </button>
                        );
                      }
                      if (choiceText.includes("라이터")) {
                        return (
                          <button key={`c-${index}`} className="choice-card" onClick={() => handleBorrowLighter(choiceText)} style={{ borderLeftColor: "var(--neon-gold)" }}>
                            <span className="choice-num">{index === 0 ? "I" : index === 1 ? "II" : "III"}.</span> {choiceText}
                          </button>
                        );
                      }
                      return (
                        <button key={`c-${index}`} className="choice-card" onClick={() => handleChoice(choiceText)}>
                          <span className="choice-num">{index === 0 ? "I" : index === 1 ? "II" : "III"}.</span> {choiceText}
                        </button>
                      );
                    })}

                    {/* 자유 텍스트 직접 입력창 */}
                    <form onSubmit={handleCustomInputSubmit} className="custom-input-form">
                      <input
                        type="text"
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="하고 싶은 말을 직접 적어 건네게..."
                        className="custom-input-field"
                      />
                      <button type="submit" className="custom-input-btn">전송</button>
                    </form>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* 4. 카운터 테이블 오버레이 & 재료 트레이 */}
        <div className={`bar-table-overlay ${showTable ? "active" : ""}`}>
          <img src="/cocktail table.png?v=3" alt="카운터 테이블" className="bar-table-image" />
          
          <div className="ingredients-tray">
            {cocktailInfo?.ingredients.map((ingName, idx) => {
              const isVisible = visibleIngredients.includes(idx);
              return (
                <div 
                  key={`ing-${idx}`} 
                  className={`ingredient-card ${isVisible ? "visible" : ""}`}
                >
                  <div className="ingredient-image-wrapper">
                    <img
                      src={`https://www.thecocktaildb.com/images/ingredients/${encodeURIComponent(ingName)}-Medium.png`}
                      alt={ingName}
                      className="ingredient-image"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fallback === "1") return;
                        img.dataset.fallback = "1";
                        img.src = "/whiskey_glass.png";
                      }}
                    />
                  </div>
                  <span className="ingredient-name">{ingName}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. 최종 완성 칵테일 서빙 모달 */}
        {showCocktailModal && cocktailInfo && (
          <div className="cocktail-modal-overlay">
            <div className="cocktail-modal-card">
              <div className="modal-header">
                <span className="modal-subtitle">Your Special Drink</span>
                <h2 className="modal-title">{cocktailInfo.name}</h2>
              </div>
              
              <div className="modal-body">
                <div className="modal-image-wrapper">
                  <img
                    src={cocktailInfo.image}
                    alt={cocktailInfo.name}
                    className="modal-cocktail-image"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallback === "1") return;
                      img.dataset.fallback = "1";
                      img.src = "/whiskey_glass.png";
                    }}
                  />
                </div>
                
                <div className="modal-details">
                  <div className="meaning-box">
                    <span className="box-label">퓽스턴이 담은 의미</span>
                    <p className="meaning-text">“ {cocktailMeaning} ”</p>
                  </div>
                  
                  <div className="ingredients-box">
                    <span className="box-label">레시피 재료 (Ingredients)</span>
                    <div className="ingredients-list">
                      {cocktailInfo.ingredients.map((ing, i) => (
                        <span key={i} className="ingredient-badge">{ing}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="modal-footer">
                <button className="btn-drink" onClick={handleDrink}>
                  칵테일을 천천히 들이켜본다.
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 취함 수치 스테이터스 바 (대화 진행 중일 때만 상시 노출) */}
        {phase === "inside" && (
          <div className="drunk-status-container" onClick={() => setShowDrunkGuide(true)} style={{ cursor: "pointer" }}>
            <div className="whiskey-glass-wrapper">
              {/* 잔 뒤에서 차오르는 액체 */}
              <div className="whiskey-liquid" style={{ height: `${drunkLevel}%` }} />
              {/* 위스키 잔 외곽선 이미지 */}
              <img src="/whiskey_glass.png?v=1" alt="Whiskey Glass" className="whiskey-glass-img" />
            </div>
            <div className="drunk-bar-info">
              <span className="drunk-bar-label">Drunk Level</span>
              <span className="drunk-percentage">{drunkLevel}%</span>
            </div>
          </div>
        )}

        {/* 100% 필름 끊김 암전 및 귀가 모달 */}
        <div className={`passed-out-overlay ${isPassedOut ? "active" : ""}`}>
          <div className="passed-out-content">
            <h2 className="passed-out-title">필름이 끊겼습니다...</h2>
            <p className="passed-out-text">
              당신은 깊은 취기에 더 이상 몸을 가누지 못합니다.<br />
              바텐더 퓽스턴이 테이블을 짚고 비틀거리는 당신을 보고는,<br />
              정중한 목례와 함께 대리택시를 불러 귀가를 도왔습니다.
            </p>
            <button className="btn-passed-out-exit" onClick={handleGoHome}>
              바 문을 나서며 정신을 차린다.
            </button>
          </div>
        </div>

        {/* 취기 가이드 모달 */}
        {showDrunkGuide && (
          <div className="cocktail-modal-overlay" onClick={() => setShowDrunkGuide(false)}>
            <div className="menu-guide-image-container" onClick={(e) => e.stopPropagation()}>
              {/* 한글/영문 텍스트가 양피지 위에 직접 고화질 합성된 완성 이미지 출력 */}
              <img src="/drunk_guide_menu.png?v=9" alt="Drunk Level Guide" className="menu-guide-large-img" />
              <button className="btn-guide-close-overlay" onClick={() => setShowDrunkGuide(false)}>
                닫기
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6. 귀가 중 트랜지션 화면 */}
      {phase === "heading_home" && (
        <div className="heading-home-overlay">
          <div className="heading-home-content">
            <p className="heading-home-text notranslate" translate="no">바를 뒤로한 채 집으로 향하는 길...</p>
            {isReflecting && (
              <p className="heading-home-loading notranslate" translate="no">
                오늘 밤의 대화를 기억 속에 얹어두는 중...
              </p>
            )}
          </div>
        </div>
      )}

      {/* 7. 집 화면 (독백) */}
      {phase === "home" && (
        <div className="home-view">
          <div className="home-background" style={{ backgroundImage: "url('/home.jpg')" }} />
          <div className="home-monologue-container notranslate" translate="no">
            <p className="home-monologue-text" key={homeMonologueIdx}>
              {dynamicMonologues.length >= 5 
                ? dynamicMonologues[homeMonologueIdx] 
                : HOME_MONOLOGUES[homeMonologueIdx]}
            </p>
            <div className="home-monologue-footer">
              {homeMonologueIdx < (dynamicMonologues.length >= 5 ? dynamicMonologues.length : HOME_MONOLOGUES.length) - 1 ? (
                <button 
                  className="btn-monologue-next" 
                  onClick={() => setHomeMonologueIdx(prev => prev + 1)}
                >
                  다음 ➔
                </button>
              ) : (
                <button 
                  className="btn-monologue-reset" 
                  onClick={handleReset}
                >
                  {sleepPhrase}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 8. 흡연 전환용 암전 화면 (검은색 페이드 아웃용 단색 투명 오버레이) */}
      {phase === "heading_smoking" && (
        <div className="heading-home-overlay fade-transition-active" />
      )}

      {/* 9. 흡연 화면 (독백 및 스페이스바 인터랙션) */}
      {phase === "smoking" && (
        <div className="home-view smoking-view">
          <div className="home-background" style={{ backgroundImage: "url('/smoking.png?v=2')" }} />
          
          {hasLighter ? (
            /* 라이터가 있는 경우: 실시간 1인칭 흡연 모드 (HUD 우측 패널 제거 및 중앙 집중화) */
            <div className="smoking-hud-container centered">
              {/* 화면 상단 중앙: 담배 잔여량 게이지 및 가이드 */}
              <div className="smoking-top-bar notranslate" translate="no">
                <div className="cigarette-visual-gauge centered-gauge">
                  <div className="cigarette-bar-container">
                    <div className="cigarette-bar-fill" style={{ width: `${cigaretteAmount}%` }} />
                  </div>
                  <span className="gauge-percentage">담배 남은 양: {Math.ceil(cigaretteAmount)}%</span>
                </div>
                {cigaretteAmount > 0 && (
                  <p className="smoking-space-guide">Spacebar를 누르고 있으면 담배 연기를 들이마십니다</p>
                )}
              </div>

              {/* 화면 정중앙: AI 독백 텍스트 */}
              <div className="smoking-center-thoughts notranslate" translate="no">
                <div className="smoking-thought-card transparent-card">
                  {isMonologueLoading ? (
                    <p className="smoking-thought-text loading-monologue">밤공기 속에서 생각을 정리하는 중...</p>
                  ) : (
                    <p className="smoking-thought-text auto-fade" key={cigaretteAmount <= 0 ? "finished" : smokingThoughtsIdx}>
                      {cigaretteAmount <= 0 
                        ? "담배를 전부 태웠다. 머리가 한결 맑아졌군."
                        : (smokingMonologues[smokingThoughtsIdx] || "차가운 밤공기가 가슴 속을 채운다.")}
                    </p>
                  )}
                </div>
              </div>

              {/* 1인칭 시점 담배를 쥔 손 이미지 (배경 제거된 투명 PNG + 캐시 버스팅) */}
              {(isLit || smokingState === "lighting") && (
                <div className="smoking-hand-wrapper">
                  <img 
                    src={
                      (smokingState === "lighting" ? "/smoking_lighting.png" :
                      smokingState === "inhaling" ? "/smoking_inhaling_fpp.png" :
                      "/smoking_inhaling.png") + `?v=clean_${smokingState}_v6`
                    } 
                    alt="Smoking Hand" 
                    className={`smoking-hand-img ${smokingState}`}
                  />
                </div>
              )}

              {/* 스페이스바 뗄 때 내뿜는 담배 연기 분사 연출 */}
              {showExhaleSmoke && (
                <div className="exhale-smoke-container">
                  <div className="smoke-puff puff-1" />
                  <div className="smoke-puff puff-2" />
                </div>
              )}

              {/* 담배를 다 피웠을 때만 나타나는 복귀 버튼 */}
              {cigaretteAmount <= 0 && (
                <div className="smoking-exit-action">
                  <button className="btn-monologue-reset btn-exit-smoking" onClick={handleReturnToBar}>
                    다시 문을 열고 바 안으로 들어간다
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* 라이터가 없는 경우: 경고 및 강제 복귀 */
            <div className="home-monologue-container notranslate" translate="no">
              <p className="home-monologue-text">
                바깥 바람은 차갑지만, 수중에 담배에 불을 붙일 라이터가 없다.<br />
                이대로 서 있어봐야 추울 뿐이다. 퓽스턴에게 라이터를 빌려달라고 하자.
              </p>
              <div className="home-monologue-footer">
                <button className="btn-monologue-reset" onClick={handleReturnToBar}>
                  다시 문을 열고 바 안으로 들어간다
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
