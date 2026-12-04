export function classify(values: number[], mode: string): string {
  let result = "";
  for (const value of values) {
    if (value > 0) {
      if (mode === "a") {
        for (let i = 0; i < value; i++) {
          if (i % 2 === 0) {
            result += "a";
          } else if (i % 3 === 0) {
            result += "b";
          } else {
            result += "c";
          }
        }
      } else if (mode === "b") {
        while (result.length < value) {
          result += value > 10 ? "x" : "y";
        }
      } else {
        result += mode && value ? "z" : "w";
      }
    } else if (value < -10 || (value > -5 && mode !== "c")) {
      result += "-";
    }
  }
  return result;
}
