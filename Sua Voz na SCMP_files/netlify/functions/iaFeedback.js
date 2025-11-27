// netlify/functions/iaFeedback.js

export const handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") {
      return {
        statusCode: 405,
        body: JSON.stringify({ error: "Método não permitido. Use POST." })
      };
    }

    const body = JSON.parse(event.body || "{}");
    const texto = body.texto?.trim();

    if (!texto) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Campo 'texto' é obrigatório." })
      };
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.error("OPENAI_API_KEY não definida.");
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Serviço de IA não está configurado." })
      };
    }

    const prompt = `
Analisa o seguinte feedback de um colaborador da Santa Casa da Misericórdia do Porto.

Tarefas:
1) Produzir um RESUMO objetivo (1 a 3 frases), mantendo o respeito e o sentido original.
2) Classificar o TIPO de feedback numa das opções: "reclamacao", "elogio", "sugestao", "outro".
3) Indicar o SENTIMENTO geral: "muito_negativo", "negativo", "neutro", "positivo", "muito_positivo".

DEVOLVE APENAS um objeto JSON válido, sem texto adicional, no formato:

{
  "resumo": "...",
  "tipo": "reclamacao | elogio | sugestao | outro",
  "sentimento": "muito_negativo | negativo | neutro | positivo | muito_positivo"
}

Feedback:
"""${texto}"""
`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          {
            role: "system",
            content: "És um assistente que analisa feedback de colaboradores em Portugal. Responde sempre em JSON válido."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.2
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Erro da OpenAI:", errorText);
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Erro ao contactar o serviço de IA." })
      };
    }

    const data = await response.json();
    const conteudo = data?.choices?.[0]?.message?.content || "";

    let resultado;
    try {
      resultado = JSON.parse(conteudo);
    } catch (e) {
      console.error("JSON inválido devolvido pela IA:", conteudo);
      return {
        statusCode: 500,
        body: JSON.stringify({
          error: "Resposta da IA não pôde ser interpretada.",
          raw: conteudo
        })
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        resumo: resultado.resumo,
        tipo: resultado.tipo,
        sentimento: resultado.sentimento
      })
    };

  } catch (err) {
    console.error("Erro na função iaFeedback:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Erro interno na função IA." })
    };
  }
};
