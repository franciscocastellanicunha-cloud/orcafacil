import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "./env";

// Páginas que qualquer pessoa pode abrir sem estar logada.
const ROTAS_PUBLICAS = ["/login", "/cadastro", "/esqueci-senha", "/auth", "/termos", "/privacidade", "/cancelamento", "/sobre", "/robots.txt", "/sitemap.xml", "/opengraph-image"];

// Páginas que não fazem sentido para quem já está logado.
const ROTAS_SO_DESLOGADO = ["/login", "/cadastro", "/esqueci-senha"];

function comeca(pathname: string, rotas: string[]) {
  return rotas.some((r) => pathname === r || pathname.startsWith(r + "/"));
}

// Roda antes de cada página: renova a sessão e decide se a pessoa pode entrar.
export async function updateSession(request: NextRequest) {
  const { url, key } = supabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Importante: não colocar código entre createServerClient e getUser.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Página inicial: visitante vê o site de vendas; quem já tem conta vai direto para o painel.
  if (pathname === "/") {
    return user ? redirecionar(request, response, "/painel") : response;
  }

  if (!user && !comeca(pathname, ROTAS_PUBLICAS)) {
    return redirecionar(request, response, "/login");
  }

  if (user && comeca(pathname, ROTAS_SO_DESLOGADO)) {
    return redirecionar(request, response, "/painel");
  }

  return response;
}

// Redireciona mantendo os cookies de sessão que o Supabase acabou de atualizar.
function redirecionar(request: NextRequest, response: NextResponse, destino: string) {
  const url = request.nextUrl.clone();
  url.pathname = destino;
  url.search = "";
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}
