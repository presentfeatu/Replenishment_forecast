import { NextRequest, NextResponse } from "next/server";
import { generateSampleWorkbook } from "@/lib/sampleKits";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ preset: string }> }
) {
  const { preset } = await context.params;
  if (
    preset !== "qianniuhua" &&
    preset !== "pospal" &&
    preset !== "meituan_shangou"
  ) {
    return NextResponse.json({ error: "不支持的样本类型" }, { status: 400 });
  }

  const { filename, buffer } = generateSampleWorkbook(preset);
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(
        filename
      )}`,
    },
  });
}
