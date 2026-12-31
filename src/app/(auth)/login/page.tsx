import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar | OrçaSempre" };

const MENSAGENS: Record<string, string> = {
  link: "O link expirou ou já foi usado. Faça login ou peça um novo link.",
  google: "Não foi possível entrar com o Google. Tente novamente.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  // O formulário aparece na hora; a mensagem de erro da URL (se houver) chega logo depois.
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginComMensagem searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginComMensagem({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { erro } = await searchParams;
  const mensagem = typeof erro === "string" ? MENSAGENS[erro] : undefined;
  return <LoginForm erroInicial={mensagem} />;
}
