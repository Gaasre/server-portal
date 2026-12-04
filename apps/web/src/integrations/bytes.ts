/** A size in bytes as a figure and its unit: "412" "GB", "1.2" "TB". */
export function bytes(n: number) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let v = n;
  let i = 0;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000;
    i++;
  }
  return { value: String(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)), unit: units[i] ?? 'B' };
}
