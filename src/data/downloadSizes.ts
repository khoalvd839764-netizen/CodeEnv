// Dung lượng tải ước tính (MB) cho mỗi recipe, gồm trình cài đặt và runtime mặc định.
// Đây là số gần đúng để người dùng hình dung trước khi tải, không phải số đo chính xác.
export const RECIPE_DOWNLOAD_MB: Record<string, number> = {
  python: 45,
  nodejs: 40,
  cpp: 220,
  docker: 400,
  git: 60,
  vscode: 100,
  rust: 300,
  go: 75,
  java: 190,
  dotnet: 200,
  php: 40,
  flutter: 1100,
  kotlin: 90,
  zig: 80,
  julia: 150,
  r: 100,
  lua: 5,
  scala: 150,
  elixir: 60,
  haskell: 450,
  ruby: 40,
  swift: 600,
  perl: 20,
};

export const UNKNOWN_RECIPE_MB = 50;
export const OPTIONAL_PACKAGE_MB = 10;

// Tốc độ mạng giả định (MB/s) để ước tính thời gian tải.
export const ASSUMED_SPEED_MBPS = 5;

export interface EstimateItem {
  id: string;
  name: string;
  mb: number;
}

export function estimateItems(
  ids: string[],
  nameOf: (id: string) => string,
  optionalCount: (id: string) => number = () => 0
): EstimateItem[] {
  return ids.map((id) => ({
    id,
    name: nameOf(id),
    mb:
      (RECIPE_DOWNLOAD_MB[id] ?? UNKNOWN_RECIPE_MB) +
      optionalCount(id) * OPTIONAL_PACKAGE_MB,
  }));
}

export function formatSize(mb: number): string {
  return mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
}
