import { redirect } from "next/navigation";

// A raiz do site manda para o painel. Quem não estiver logado é levado ao login pelo proxy.
export default function Home() {
  redirect("/painel");
}
