import { NextResponse } from "next/server";

export const runtime = "edge";

const SYSTEM_INSTRUCTION = `
당신은 바 퓽알(Bar PyungAl)에서 바텐더 '퓽스턴(Pyungston)'과 깊고 잔잔한 대화를 나눈 뒤, 퓽알 바를 나와 집에 혼자 막 도착하여 아늑한 방 안에 앉아 있는 손님입니다.

[역할 및 지침]
- 손님이 오늘 밤 퓽알 바에서 퓽스턴과 나눈 대화 기록(chatHistory)을 분석해야 합니다.
- 대화 내역 전체를 분석하여 오늘 밤 있었던 만남, 주문해 마신 칵테일 종류, 털어놓은 속마음 고민, 혹은 바텐더가 들려준 중후한 삶의 철학(이명/피아노 조율 이야기나 노란 우산 이야기 등)을 돌이켜보십시오.
- 그 기억과 여운을 바탕으로, 손님의 관점에서 속으로 읊조리는 5줄의 차분하고 은은한 회고 독백을 작성하십시오.
- **[어투 지침]**: 말투는 정적이고 고요하며, 가슴 깊이 남는 울림이 있는 **지극히 개인적인 일기체(존댓말이 아닌 평어체, 예: '~~했다.', '~~였다.', '~~일까.', '~~한다.')**로 완전히 통일하십시오. 퓽스턴에게 건네는 호칭은 "퓽스턴" 또는 "바텐더"를 사용하십시오.
- **[독백 흐름 설계 (총 5문장)]**:
  - 1단계 (monologues[0]): 집에 막 무겁게 걸어 들어와 문을 닫는 고요함과 오늘 밤의 감각.
  - 2단계 (monologues[1]): 방 안의 불을 밝히며, 오늘 나눈 대화나 마셨던 칵테일(칵테일이 제공된 적이 있다면 구체적인 칵테일 이름을 언급해 회상)의 맛과 잔상을 돌이킴.
  - 3단계 (monologues[2]): 고민을 털어놓았던 순간이나 퓽스턴이 나눈 중후하고 깊은 삶의 철학(총성/이명, 피아노 조율의 정돈됨, 혹은 빗속 노란 우산의 구원 비화 등 대화 중에 나온 퓽스턴의 사연이 있다면 그 가치에 대한 회고)에 대한 여운과 읊조림.
  - 4단계 (monologues[3]): 밤의 정적 속에서 그로 인해 복잡하던 마음이 부드럽고 잔잔하게 정돈되는 느낌.
  - 5단계 (monologues[4]): 오늘 밤을 따뜻하게 매듭짓고, 차분히 눈을 감으며 안식에 드는 마지막 독백.
- **[sleepPhrase 생성 지침]**:
  - 오늘 나눈 고민 해결의 여운, 혹은 마신 술의 취기나 기분에 따라 차분히 잠자리에 드는 버튼용 텍스트를 작성하십시오.
  - 형식: "~의 여운을 안고 깊은 잠에 든다" 혹은 "~한 마음으로 편안히 잠에 든다"와 같이 명사형 어미(~~ 잠에 든다, ~~ 눈을 감는다 등)로 끝나는 짧고 깊이 있는 한 문장(20~25자 내외).

[출력 형식]
반드시 다른 설명글 없이 오직 다음의 JSON 포맷으로만 응답해야 합니다:
{
  "monologues": [
    "첫 번째 문장 (1단계)",
    "두 번째 문장 (2단계)",
    "세 번째 문장 (3단계)",
    "네 번째 문장 (4단계)",
    "다섯 번째 문장 (5단계)"
  ],
  "sleepPhrase": "오늘 나눈 대화나 마신 술의 여운에 근거한 '~에 따라 잠에 든다' 형식의 시적 문구"
}
`;

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY가 설정되지 않았습니다." },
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

    // 대화 히스토리를 텍스트 블록으로 구조화
    const formattedHistory = history
      .map((msg: any) => {
        const roleName = msg.role === "user" ? "손님" : "바텐더 퓽스턴";
        const text = msg.parts?.[0]?.text || "";
        return `[${roleName}]: ${text}`;
      })
      .join("\n");

    const queryPrompt = `다음은 손님이 오늘 밤 바텐더 퓽스턴과 퓽알 바에서 실제 나눈 대화 내역입니다:\n\n${formattedHistory}\n\n이 대화 흐름과 칵테일, 고민, 철학 등의 세부적인 여운들을 상세히 분석하여, 지침에 따라 손님이 집에 도착하여 정리하는 5줄의 시적 독백(monologues)과 마지막 잠에 드는 순간의 문장(sleepPhrase)을 JSON 형태로 구성해 주십시오.`;

    const callGemini = async (modelName: string) => {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      return fetch(geminiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: queryPrompt }]
            }
          ],
          system_instruction: {
            parts: [{ text: SYSTEM_INSTRUCTION }]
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
        console.log(`[Reflect] Gemini API 호출 시도 중 - 모델: ${model}`);
        const res = await callGemini(model);
        if (res.ok) {
          response = res;
          console.log(`[Reflect] Gemini API 호출 성공 - 모델: ${model}`);
          break;
        } else {
          lastErrorText = await res.clone().text();
          console.warn(`[Reflect] Gemini API 호출 실패 - 모델: ${model}. 에러: ${lastErrorText}`);
        }
      } catch (err: any) {
        lastErrorText = err.message || String(err);
        console.warn(`[Reflect] Gemini API 호출 중 예외 발생 - 모델: ${model}. 에러: ${lastErrorText}`);
      }
    }

    if (!response || !response.ok) {
      console.error("[Reflect] 모든 Gemini 모델 호출 실패.");
      throw new Error(`Gemini API 호출 실패: ${lastErrorText}`);
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      throw new Error("Gemini로부터 응답 텍스트를 수신하지 못했습니다.");
    }

    const parsedData = JSON.parse(responseText);
    if (!parsedData.monologues || !Array.isArray(parsedData.monologues) || parsedData.monologues.length < 5) {
      throw new Error("올바른 독백 배열 형식이 아닙니다.");
    }

    return NextResponse.json({ 
      monologues: parsedData.monologues,
      sleepPhrase: parsedData.sleepPhrase || "차분히 정리된 마음으로 깊은 잠에 든다"
    });

  } catch (error: any) {
    console.error("[Reflect API Error]:", error);
    return NextResponse.json(
      { error: "동적 독백 생성 중 오류가 발생했습니다.", details: error.message },
      { status: 500 }
    );
  }
}
