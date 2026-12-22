/** Temas de "Aparência" (as cores ficam em src/app/temas.css). A escolha fica só neste aparelho; nada vai para o servidor. */
export const CHAVE_TEMA = "atestados-tema";
export const TEMA_PADRAO = "institucional";
export const TEMAS = [
  { id: "institucional", nome: "Pão dos Pobres" },
  { id: "rs", nome: "Rio Grande do Sul" },
  { id: "brasil", nome: "Brasil" },
  { id: "roxo", nome: "Roxo vibrante" },
  { id: "azul", nome: "Azul elétrico" },
  { id: "rosa", nome: "Rosa-choque" },
  { id: "vermelho", nome: "Vermelho cereja" },
  { id: "laranja", nome: "Laranja" },
  { id: "amarelo", nome: "Amarelo sol" },
  { id: "verde", nome: "Verde-limão" },
  { id: "turquesa", nome: "Turquesa" },
  { id: "arco-iris", nome: "Arco-íris" },
  { id: "neon", nome: "Noite neon" },
] as const;

/** Roda no <head>, antes de a tela aparecer: sem isto, a tela piscaria nas cores antigas a cada página. */
export const SCRIPT_DO_TEMA = `try{var t=localStorage.getItem(${JSON.stringify(CHAVE_TEMA)});if(${JSON.stringify(TEMAS.map((t) => t.id))}.indexOf(t)>0)document.documentElement.dataset.tema=t}catch(e){}`;
