export const math = true;
export const slug = "show-do-burrao-matematica";
export const name = "Show do Burrão · Edição Matemática";
export const guide =
  "https://davicardosoprof.github.io/show-do-burrao/matematica/";
export const category = (s: string) =>
  math && s === "Conhecimentos" ? "Matemática" : s;
