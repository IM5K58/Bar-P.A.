import { NextResponse } from "next/server";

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

    const systemInstruction = `
당신은 "퓽알 바(PyungAl Bar)"에서 방금 전까지 바텐더 '퓽스턴(Pyungston)'과 깊거나 가벼운 대화를 나누고, 잠시 담배를 피우기 위해 바깥 차가운 밤공기 아래 서 있는 손님(나)의 '내면 독백'을 작성하는 AI입니다.

[상황 및 설정]
- 당신(손님)은 방금 전 바 안에서 바텐더와 대화(제공되는 history 참고)를 나누다 바깥바람을 쐬며 담배를 피우러 나왔습니다.
- 손에 쥔 담배에 불을 붙이고, 타들어 가는 담배 연기를 바라보며 조금 전 바 안에서 나눴던 대화의 흐름이나 자신의 삶, 밤공기의 쓸쓸함 등을 차분히 곱씹는 상태입니다.
- **[극도로 중요 - 말투]**: 독백은 반드시 **일기체(반말, "~했다", "~구나", "~군", "~다")**로 작성하십시오. 정중한 높임말이나 바텐더에게 건네는 투가 아닌, 오직 스스로에게 읊조리는 내면의 목소리여야 합니다.

[작성 규칙]
1. 제공된 대화 기록(history)의 핵심 주제, 분위기, 혹은 바텐더가 건넨 말의 여운을 자연스럽게 반영하여 독백을 구성하십시오.
2. 쓸쓸하고 정적이며 깊이 있는 분위기로 작성하십시오.
3. 총 5개의 독백 문장을 생성하십시오. 각각의 독백은 한 줄(1~2문장)로 완결되어야 합니다.
4. 출력 형식은 다른 설명 없이 오직 다음의 JSON 문자열 배열 포맷으로만 응답해야 합니다:
[
  "첫 번째 독백 문장",
  "두 번째 독백 문장",
  "세 번째 독백 문장",
  "네 번째 독백 문장",
  "다섯 번째 독백 문장"
]
`;

    const callGemini = async (modelName: string) => {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
      return fetch(geminiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: history,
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
      "gemini-3-flash-preview",
      "gemini-3.5-flash",
      "gemini-3.1-flash-lite",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite"
    ];

    let response: Response | null = null;
    let lastErrorText = "";

    for (const model of modelsToTry) {
      try {
        console.log(`Gemini API 독백 호출 시도 중 - 모델: ${model}`);
        const res = await callGemini(model);
        if (res.ok) {
          response = res;
          console.log(`Gemini API 독백 호출 성공 - 모델: ${model}`);
          break;
        } else {
          lastErrorText = await res.clone().text();
          console.warn(`Gemini API 독백 호출 실패 - 모델: ${model}. 에러: ${lastErrorText}`);
        }
      } catch (err: any) {
        lastErrorText = err.message || String(err);
        console.warn(`Gemini API 독백 호출 중 예외 발생 - 모델: ${model}. 에러: ${lastErrorText}`);
      }
    }

    if (!response || !response.ok) {
      console.error("Gemini API 독백 모든 후보 모델 호출 실패.");
      return NextResponse.json(
        { error: "독백 생성에 실패했습니다." },
        { status: 502 }
      );
    }

    const data = await response.json();
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!responseText) {
      return NextResponse.json(
        { error: "Gemini로부터 독백 응답 텍스트를 받지 못했습니다." },
        { status: 502 }
      );
    }

    let monologues = JSON.parse(responseText);
    if (!Array.isArray(monologues)) {
      throw new Error("Response is not an array");
    }

    if (monologues.length < 5) {
      const fallback = [
        "바깥바람이 제법 차갑다. 담배 한 개비에 불을 붙인다.",
        "빨갛게 피어오르는 담배 연기가 밤하늘의 어둠 속으로 은은히 흩어진다.",
        "차가운 밤공기를 들이마시니, 조금 전 마신 술기운이 기분 좋게 요동친다.",
        "멀리서 들려오는 밤거리의 소음 속에서, 잠시 혼자만의 깊은 생각에 잠겨본다.",
        "타들어 간 담배꽁초를 비벼 끄고, 다시 따뜻한 퓽알바의 문을 바라본다."
      ];
      monologues = [...monologues, ...fallback.slice(monologues.length)];
    }

    return NextResponse.json({ monologues });

  } catch (error: any) {
    console.error("Monologue API Route Error:", error);
    return NextResponse.json({
      monologues: [
        "바깥바람이 제법 차갑다. 담배 한 개비에 불을 붙인다.",
        "빨갛게 피어오르는 담배 연기가 밤하늘의 어둠 속으로 은은히 흩어진다.",
        "차가운 밤공기를 들이마시니, 조금 전 마신 술기운이 기분 좋게 요동친다.",
        "멀리서 들려오는 밤거리의 소음 속에서, 잠시 혼자만의 깊은 생각에 잠겨본다.",
        "타들어 간 담배꽁초를 비벼 끄고, 다시 따뜻한 퓽알바의 문을 바라본다."
      ]
    });
  }
}
