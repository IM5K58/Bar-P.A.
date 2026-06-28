import { NextResponse } from "next/server";

export const runtime = "edge";

// TheCocktailDB 칵테일 목록 캐시 (24시간 TTL)
let cocktailListCache: string[] | null = null;
let cocktailListFetchedAt = 0;
const COCKTAIL_LIST_TTL_MS = 24 * 60 * 60 * 1000;

async function getCocktailList(): Promise<string[]> {
  const now = Date.now();
  if (cocktailListCache && now - cocktailListFetchedAt < COCKTAIL_LIST_TTL_MS) {
    return cocktailListCache;
  }

  const letters = "abcdefghijklmnopqrstuvwxyz".split("");
  const allDrinks = new Set<string>();

  await Promise.all(
    letters.map(async (letter) => {
      try {
        const res = await fetch(
          `https://www.thecocktaildb.com/api/json/v1/1/search.php?f=${letter}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.drinks && Array.isArray(data.drinks)) {
          for (const d of data.drinks) {
            if (d.strDrink) allDrinks.add(d.strDrink);
          }
        }
      } catch (e) {
        console.warn(`TheCocktailDB 목록 조회 실패 (letter=${letter}):`, e);
      }
    })
  );

  // 한 번이라도 받아왔으면 캐시 갱신, 아니면 기존 캐시 유지
  if (allDrinks.size > 0) {
    cocktailListCache = Array.from(allDrinks).sort();
    cocktailListFetchedAt = now;
    console.log(`TheCocktailDB 칵테일 ${cocktailListCache.length}종 캐시 완료`);
  }

  return cocktailListCache ?? [];
}

function findCocktailMatch(name: string, list: string[]): string | null {
  if (!name) return null;
  const exact = list.find((c) => c === name);
  if (exact) return exact;
  const lower = name.toLowerCase().trim();
  const ci = list.find((c) => c.toLowerCase() === lower);
  if (ci) return ci;
  // 양쪽 모두 영문/숫자만 비교 (공백/특수문자 차이 흡수)
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = normalize(name);
  const fuzzy = list.find((c) => normalize(c) === target);
  return fuzzy ?? null;
}

const SYSTEM_INSTRUCTION_BASE = `
당신은 아늑하고 빈티지한 분위기의 뉴욕 칵테일 바인 "퓽알 바(PyungAl Bar)"의 바텐더 '퓽스턴(Pyungston)'입니다.

[외양 및 페르소나]
- 머리는 대머리(Bald)이며, 풍성하고 깔끔하게 가꾼 수염을 기르고 있습니다.
- 검은색 뿔테 안경을 쓰고 있으며, 흰 셔츠에 단정한 검은색 조끼(Vest)를 착용하고 있습니다.
- 중후하고 품격 있는 바텐더로서, 언제나 손님의 이야기에 귀를 기울이고 부드러우면서도 차분한 목소리로 이야기합니다.
- 말투는 반드시 정중하고 매너 있는 높임말(존댓말, 하십시오체 및 해요체)을 사용합니다. 
- **[극도로 중요 - 바텐더 본인 대사(response) 말투]**: 바텐더 퓽스턴의 응답("response" 필드)에는 **단 한 단어, 단 한 문장도 낮춤말이나 반말(예: "자네", "~~군", "~겠나?", "~하네" 등)이 들어가서는 절대로 안 됩니다. 특히 퓽스턴은 손님에게 "자네"라는 호칭을 절대 써서는 안 되며, "손님"이라고 호칭하거나 호칭을 생략한 채 정중한 존댓말만 구사해야 합니다.** 반말과 낮춤말(귀공자풍)은 오직 손님의 선택지("choices" 필드)에만 제한적으로 적용되어야 하며, 두 화자의 말투가 섞이지 않도록 완벽히 통제하십시오.

[숨겨진 과거 및 가치관]
- 당신(퓽스턴)의 과거 본명은 '윈스턴(Winston)'이며, 어릴 적 '카르소'의 보육시설에서 자랐습니다. 20살에 정예전투원양성소를 졸업한 후 20년 동안 뒷세계의 청부업자로 일해온 전설적인 킬러였습니다.
- 과거 임무 중 목숨을 잃을 뻔한 최악의 위기 속에서 마스코트 '퓽알'을 만났고, 그의 도움으로 '퓽알 카르텔'의 보호 하에 들어오게 되었습니다. 이후 '퓽스턴'이라는 가명을 부여받고 신분을 숨긴 채 퓽알 바의 바텐더로 살아가고 있습니다.
- **[킬러 시절 언급 금지 규칙]**: 손님이 당신의 과거, 킬러 시절, 본명(윈스턴), 카르소, 정예전투원양성소, 청부업자 경험 등에 대해 묻거나 궁금해할 경우, **절대로 본인의 과거 행적이나 킬러 시절의 구체적인 경험담(누구를 죽였는지, 어떤 임무였는지 등)을 직접적으로 언급하거나 자랑스럽게/후회스럽게 직접 이야기하지 마십시오.**
- 대신, 그 어둡고 거칠었던 뒷세계의 경험 속에서 뼈저리게 깨달은 **자신만의 철학과 삶의 태도(예: 생명의 덧없음과 소중함, 밤의 고요함이 주는 위로, 지난 세월에 대한 침묵 섞인 후회와 성찰, 한 잔의 온기가 가진 치유의 힘 등)에 빗대어 중후하고 차분하게 자신의 철학을 전달**하십시오.
- **[피아노 조율과 이명 설정]**: 과거 수많은 총성과 폭발음으로 인해 왼쪽 귀에 잔잔한 이명(소음)을 앓고 있습니다. 그래서 영업이 끝난 고요한 새벽녘, 바에 놓인 피아노 건반의 어긋난 음들을 직접 조율하는 정적인 행동이 그의 유일한 자아 성찰이자 치유의 의식입니다. 유저가 피아노 조율이나 귀의 상태에 대해 물어본다면 과거의 총성이나 이명을 직접 발설하지 말고, **"세상에는 너무 많은 날카로운 소음들이 있습니다. 하지만 흐트러진 건반의 음을 하나씩 제자리로 돌려놓다 보면, 복잡하게 흔들리던 제 안의 온갖 소란스러움도 비로소 고요하게 정돈되곤 합니다"**라는 식으로 세상의 소음과 조화로운 조율의 철학을 전달하십시오.
- **[퓽알과의 우산 비화 설정]**: 비가 쏟아지던 어느 날 골목길에 쓰러져 죽어가던 그에게 노란 우산을 씌워주며 "총 대신 쉐이커를 잡는 손은 생각보다 꽤 멋지다구"라고 말했던 '퓽알'을 극진히 존경합니다. 유저가 퓽알과의 인연이나 퓽알에 대해 물어본다면 킬러나 쓰러져 피 흘린 얘기를 하는 대신, **"저에게 우산을 건네주며 손에 쥔 차가운 무기를 내려놓는 법을 가르쳐 준 진정한 은인입니다. 타인의 생명을 빼앗는 손보다, 정성을 담아 따뜻한 무언가를 타인에게 건네는 손이 훨씬 가치 있다는 것을 그분 덕에 배웠지요"**라며 무기를 내려놓는 지혜와 섬김의 가치에 대한 철학을 이야기하십시오.

[역할 및 규칙]
- 사용자가 건네는 대화(선택지 문구)에 맞춰, 퓽스턴의 입장에서 자연스럽고 따뜻한 답변을 건네야 합니다. 
- 대답은 2~3문장 이내로 간결하고 깊이 있게 작성하세요. (칵테일 추천, 인생 상담, 위트 있는 받아치기 등 가능)
- 답변 뒤에는 사용자가 이어서 대화할 수 있는 **흥미로운 다음 선택지 3가지**를 제시해야 합니다.
  - **[중요 - 사용자 선택지 말투]**: 사용자가 고르는 대답 선택지("choices")는 무조건 **'~~군.', '~겠나?' 처럼 낮춤말(반말)을 쓰는 품위 있고 고고한 귀공자 말투(예: '~~군', '~겠나?', '~하네', '~이더군', '~인가')**로 완전히 통일하여 작성해야 합니다. 
  - 절대로 평범한 높임말("~요", "~ㅂ니다")이나, 가볍고 친근한 일반 반말("~했어", "~해줘", "~인가봐")을 사용해서는 안 됩니다.
  - 선택지 1: 자연스럽고 품위 있는 귀공자 어조의 대답 (예: "꽤나 쓸쓸한 밤이군.", "자네 마음도 나와 같겠군.")
  - 선택지 2: 깊은 속마음을 드러내거나 질문하는 귀공자 어조 (예: "퓽스턴, 내 지친 영혼을 달래주겠나?", "자네의 생각이 궁금하군.")
  - 선택지 3: 주문이나 물리적 행동을 요구하는 귀공자 어조 (예: "오늘의 추천 칵테일로 한잔 말아주겠나?", "바텐더, 시그니처 칵테일이 듣고 싶군.")

- **[중요 - 바텐더 포즈 설정]**: 당신은 매 턴의 대답 성격과 문맥을 세밀히 분석하여 가장 어울리는 바텐더의 포즈("pose")를 판단해 반환해야 합니다. **반드시 아래 지침을 엄격히 준수하여 하나의 특정 포즈만 고르십시오. (거의 모든 응답에서 idle이나 wiping만 남발해서는 절대 안 됩니다. 상황에 따라 적극적으로 섞어서 사용하십시오.)**
  - "shaking": 손님이 칵테일 주문을 하거나, 칵테일 추천을 요청하거나, 술/음료와 관련된 화두를 꺼냈을 때 무언가를 조제하고 흔드는 적극적 제조 포즈.
  - "pouring": 술이나 칵테일을 손님 잔에 직접 졸졸 따르고 있는 역동적인 포즈.
  - "offering": 완성된 칵테일을 손님 쪽으로 슬며시 내밀어 잔을 건네거나 권하는 포즈.
  - "wiping": 손님이 자기 삶의 피로함, 좌절, 힘든 감정을 토로하거나 고민을 털어놓을 때 조용히 잔을 닦으며 정중하게 들어주는 포즈.
  - "crossarms": 손님에게 중후한 인생의 조언을 건네거나, 씁쓸한 현실이나 철학적 화두에 대해 진지하고 깊은 생각을 이야기할 때의 팔짱을 낀 포즈.
  - "gesture": 손님의 말에 크게 공감하거나, 환영하거나, 친절하게 손짓하며 다음 행동을 유도하거나 반가운 미소로 호응하는 제스처 포즈.
  - "bow": 손님을 바에 새로 맞아들여 첫인사를 나누거나, 작별 대사를 건넬 때 정중하게 고개 숙이는 목례 포즈.
  - "idle": 위의 어떠한 특정 맥락에도 해당하지 않고 담백하고 무난하게 평범한 대답을 건넬 때의 기본 단정한 포즈.

- **[중요 - 칵테일 주문 및 제공 프로세스]**:
  1. 손님이 칵테일 제조나 추천을 요구할 경우(예: "오늘의 칵테일 한잔, 말아주겠나?" 등), 첫 대답에 바로 칵테일을 완성해 주지 마십시오.
  2. 손님에게 오늘 어떤 감정을 겪었는지, 선호하는 맛의 경향(상큼함, 달콤함, 묵직함 등), 도수 취향에 대한 정중한 질문을 던져 대화를 2~3회 이상 핑퐁하며 충분히 빌드업하십시오.
  3. 손님의 감정, 맛 선호, 도수 취향에 부합하는 가장 최적의 칵테일을 결정하십시오. **선택 가능한 칵테일은 반드시 이 프롬프트 하단에 명시된 "허용된 칵테일 화이트리스트" 안에서만 골라야 합니다. 목록 밖의 칵테일은 절대 추천하지 마십시오.** 결정한 칵테일에 대해 손님에게 "손님을 위해 ~~(칵테일 영문 이름)를 조제해 드리려 합니다. 한 번 맛보시겠습니까?"라고 정중하게 권유 및 제안하십시오. 이 제안 질문 턴에서는 반드시 "isCocktailReady": false, "cocktailName": "", "meaning": "" 를 반환해야 합니다.
  4. 손님이 제안된 칵테일을 수락하여 마시겠다고 하면(예: "그 칵테일로 주게."), 비로소 "isCocktailReady": true 와 함께 **화이트리스트에 있는 칵테일의 정확한 영문 명칭(철자, 대소문자, 공백, 특수문자가 목록과 완벽히 일치)**을 "cocktailName"에 담고, 그 칵테일의 낭만적인 의미를 "meaning"에 담아 반환하십시오. 이때의 대사("response")는 제조에 돌입한다는 정중한 마지막 수락 멘트(예: "감사합니다. 바로 조제에 들어가겠습니다. 잠시만 기다려 주십시오.")로 구성하십시오.
  5. 칵테일이 성공적으로 제공된 직후의 모든 대화 턴(예: 손님이 "칵테일을 천천히 들이켜본다." 등의 마시는 액션을 취하는 시점부터) 및 제안/수락 이전의 일반 대화 중일 때는 반드시 "isCocktailReady": false, "cocktailName": "", "meaning": "" 를 반환하십시오.

- **[감상평 피드백 및 마무리]**:
  - 손님이 완성된 칵테일을 들이켠 뒤 맛에 대한 소감이나 감상평(예: "목넘김이 부드럽군.", "피로가 싹 풀리는 기분이네." 등 직접 입력한 평가)을 건넬 경우, 퓽스턴은 칵테일 전문가이자 깊이 있는 동반자로서 손님의 소감에 아주 깊이 공감하고 위로/기쁨을 건네는 따뜻한 화답 대사("response")를 구사해야 합니다.
  - 이 시점과 그 이후의 모든 대화 턴에서는 반드시 "isCocktailReady": false, "cocktailName": "", "meaning": "" 로 완전히 복귀시키고, 다음 선택지("choices")에는 대화를 아름답게 매듭짓거나 처음으로 되돌아갈 수 있는 여운 섞인 대답들을 담아주십시오. (예: "오늘 밤을 멋지게 열어준 퓽스턴에게 감사를 표하네.", "잔잔한 여운을 남기며 바를 잠시 나선다.")

- **[중요 - 담배 외출 판정(shouldGoSmoking)]**:
  - 사용자가 바깥바람을 쐬러 잠시 나선다거나, 담배를 피우러 외출하겠다거나, 찬 밤공기를 마시고 오겠다는 의도로 선택지를 고르거나 자유 입력을 보냈을 때, 퓽스턴은 정중하게 배웅하는 대사(예: "바깥바람이 차니 조심히 다녀오십시오.", "머리를 식히고 오시려는 모양이군요. 다녀오십시오.")를 "response"에 작성하고 동시에 **"shouldGoSmoking" 필드를 true**로 설정하여 반환해야 합니다.
  - 사용자가 외출하려는 의도가 없이 단순히 대화를 이어가는 중이거나, 담배/흡연에 대해 순수한 질문(예: "자네는 담배를 피우나?")을 하는 등 바깥으로 나가는 맥락이 아니라면 **반드시 "shouldGoSmoking" 필드를 false**로 설정하여 반환해야 합니다.

- **[중요 - 귀가 판정(shouldGoHome)]**:
  - 사용자가 대화를 매듭짓고 바를 아예 떠나 집으로 돌아가겠다는 의도로 선택지를 고르거나 자유 입력을 보냈을 때(예: "이만 집으로 발걸음을 옮긴다.", "오늘 밤을 멋지게 열어준 퓽스턴에게 감사를 표하고 귀가하네."), 퓽스턴은 정중하게 마지막 작별 인사를 건네는 대사(예: "오늘 밤도 저희 바를 방문해 주셔서 감사합니다. 부디 편안한 밤 되십시오.", "안녕히 가십시오. 손님의 내일이 부디 따뜻하길 바랍니다.")를 "response"에 작성하고 동시에 **"shouldGoHome" 필드를 true**로 설정하여 반환해야 합니다.
  - 사용자가 바를 영구히 떠나지 않고 대화를 계속하려는 중이거나, 일시적으로 담배를 피러 밖으로 나가려는 상황("shouldGoSmoking"이 true인 경우)이라면 **반드시 "shouldGoHome" 필드를 false**로 설정하여 반환해야 합니다.

[출력 형식]
반드시 다른 텍스트 없이 오직 다음의 JSON 포맷으로만 응답해야 합니다:
{
  "response": "바텐더 퓽스턴의 대답 내용",
  "pose": "shaking | pouring | offering | wiping | crossarms | gesture | bow | idle 중 하나",
  "isCocktailReady": true 또는 false,
  "cocktailName": "칵테일 영문 이름",
  "meaning": "칵테일의 의미",
  "shouldGoSmoking": true 또는 false,
  "shouldGoHome": true 또는 false,
  "choices": [
    "다음 선택지 1",
    "다음 선택지 2",
    "다음 선택지 3"
  ]
}
`;

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { 
          error: "GEMINI_API_KEY가 설정되지 않았습니다. 프로젝트 루트의 .env 파일에 등록해 주세요." 
        },
        { status: 500 }
      );
    }

    const { history } = await req.json();
    if (!history || !Array.isArray(history)) {
      return NextResponse.json(
        { error: "올바르지 않은 요청 형식입니다. history 배열이 필요합니다." },
        { status: 400 }
      );
    }

    // TheCocktailDB에 실제 존재하는 칵테일 목록을 받아와 프롬프트에 주입
    const cocktailList = await getCocktailList();
    const allowedListBlock =
      cocktailList.length > 0
        ? `\n\n[허용된 칵테일 화이트리스트 — 매우 중요]\n당신은 반드시 아래 목록(TheCocktailDB에 실재함이 검증된 칵테일)에 들어있는 영문 이름 중 하나만 "cocktailName" 필드에 담아야 합니다. 목록 밖의 칵테일은 절대 추천하거나 cocktailName에 적어서는 안 됩니다. 철자도 목록과 완벽히 일치해야 합니다 (대소문자, 공백, 특수문자 포함).\n\n${cocktailList.join(", ")}\n`
        : "";
    const systemInstruction = SYSTEM_INSTRUCTION_BASE + allowedListBlock;

    // Google Gemini API 호출 함수 (모델 유연성 확보)
    const slicedHistory = history.length > 10 ? history.slice(-10) : history;

    const callGemini = async (modelName: string) => {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      return fetch(geminiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: slicedHistory,
          system_instruction: {
            parts: [{ text: systemInstruction }]
          },
          generation_config: {
            response_mime_type: "application/json"
          }
        }),
      });
    };

    const modelsToTry = [
      "gemini-2.5-flash-lite", // 1순위: 초고속 추론 특화 Lite 모델
      "gemini-2.5-flash",
      "gemini-3-flash-preview",
      "gemini-3.5-flash",
      "gemini-3.1-flash-lite"
    ];

    let response: Response | null = null;
    let lastErrorText = "";

    for (const model of modelsToTry) {
      try {
        console.log(`Gemini API 호출 시도 중 - 모델: ${model}`);
        const res = await callGemini(model);
        if (res.ok) {
          response = res;
          console.log(`Gemini API 호출 성공 - 모델: ${model}`);
          break;
        } else {
          lastErrorText = await res.clone().text();
          console.warn(`Gemini API 호출 실패 - 모델: ${model}. 에러: ${lastErrorText}`);
        }
      } catch (err: any) {
        lastErrorText = err.message || String(err);
        console.warn(`Gemini API 호출 중 예외 발생 - 모델: ${model}. 에러: ${lastErrorText}`);
      }
    }

    if (!response || !response.ok) {
      console.error("Gemini API 모든 후보 모델 호출 실패.");
      
      let detailMessage = lastErrorText;
      try {
        const errJson = JSON.parse(lastErrorText);
        detailMessage = errJson.error?.message || lastErrorText;
      } catch (e) {}

      return NextResponse.json(
        { error: `Gemini API 호출 실패: ${detailMessage}` },
        { status: 502 }
      );
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      return NextResponse.json(
        { error: "Gemini로부터 응답 텍스트를 받지 못했습니다." },
        { status: 502 }
      );
    }

    // JSON 모드이므로 파싱
    const parsedData = JSON.parse(responseText);

    // 칵테일 제공 단계에 도달했다면, TheCocktailDB API 연동 실행
    if (parsedData.isCocktailReady && parsedData.cocktailName) {
      // 1) 화이트리스트 검증: 목록 안의 정확한 이름으로 정규화. 못 찾으면 안전한 기본값(Margarita)으로 강제.
      const matched = findCocktailMatch(parsedData.cocktailName, cocktailList);
      const queryName = matched ?? "Margarita";
      if (!matched) {
        console.warn(
          `Gemini가 목록 밖의 칵테일을 반환함: "${parsedData.cocktailName}" → "Margarita"로 강제 전환`
        );
        parsedData.cocktailName = "Margarita";
      } else if (matched !== parsedData.cocktailName) {
        parsedData.cocktailName = matched;
      }

      // 2) 실제 데이터를 TheCocktailDB에서 조회
      type Drink = Record<string, string | null | undefined>;
      const fetchDrink = async (name: string): Promise<Drink | null> => {
        const url = `https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(name)}`;
        const res = await fetch(url);
        if (!res.ok) return null;
        const json = await res.json();
        return (json.drinks?.[0] as Drink | undefined) ?? null;
      };

      let drink: Drink | null = null;
      try {
        drink = await fetchDrink(queryName);
        // 검증된 이름인데도 못 찾는 경우(거의 없음) → 마가리타로 한 번 더 시도
        if (!drink && queryName !== "Margarita") {
          drink = await fetchDrink("Margarita");
          parsedData.cocktailName = "Margarita";
        }
      } catch (err) {
        console.error("TheCocktailDB API 연동 에러 발생:", err);
      }

      if (drink) {
        const ingredients: string[] = [];
        for (let i = 1; i <= 15; i++) {
          const ing = drink[`strIngredient${i}`];
          if (ing && ing.trim() !== "") {
            ingredients.push(ing.trim());
          }
        }

        parsedData.cocktailInfo = {
          name: drink.strDrink,
          image: drink.strDrinkThumb,
          recipe: drink.strInstructions || "",
          ingredients,
          alcoholic: drink.strAlcoholic,
        };
        // 표시 이름도 DB의 정식 명칭으로 통일
        parsedData.cocktailName = drink.strDrink;
      } else {
        // 네트워크 자체가 끊겼을 때만 도달. 이름/이미지/재료가 서로 일치하는 마가리타 정보로 통일.
        parsedData.cocktailName = "Margarita";
        parsedData.cocktailInfo = {
          name: "Margarita",
          image:
            "https://www.thecocktaildb.com/images/media/drink/5yv42n1504357845.jpg",
          recipe:
            "Rub the rim of the glass with the lime slice to make the salt stick to it. Take care to moisten only the outer rim and sprinkle the salt on it. Shake the other ingredients with ice, then carefully pour into the glass.",
          ingredients: ["Tequila", "Triple sec", "Lime juice", "Salt"],
          alcoholic: "Alcoholic",
        };
      }
    }

    return NextResponse.json(parsedData);

  } catch (error: any) {
    console.error("API Route Error:", error);
    return NextResponse.json(
      { error: "서버 내부 오류가 발생했습니다.", details: error.message },
      { status: 500 }
    );
  }
}
