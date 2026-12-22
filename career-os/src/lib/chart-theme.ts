// グラフ配色: 固定順のカテゴリ色 (validate_palette.js で light / #ffffff を検証済み)。
// 先頭はブランドのブルーグレー。4色はコントラスト 3:1 未満のため、グラフには表表示を併設する。
export const SERIES = ["#3b6ea5", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export const SEQ_NAVY = "#3b6ea5";
export const AXIS = { stroke: "#94a3b8", fontSize: 11, tickLine: false, axisLine: false } as const;
export const GRID = { stroke: "#eef1f5", vertical: false } as const;
export const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];
