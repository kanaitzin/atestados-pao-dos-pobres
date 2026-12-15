import Image from "next/image";
import logo from "../../public/brand/logo-pao-dos-pobres.png";

export function Logo({ largura = 120, className = "" }: { largura?: number; className?: string }) {
  return <Image src={logo} alt="Fundação Pão dos Pobres" width={largura} priority className={className} />;
}
