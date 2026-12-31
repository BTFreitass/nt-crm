import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shared/Logo";

export const metadata: Metadata = { title: "Política de Privacidade (LGPD) · NT CRM" };

export default function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-muted/30 py-10 px-4">
      <article className="mx-auto max-w-3xl rounded-xl border bg-background p-8 shadow-sm space-y-5 text-sm leading-relaxed">
        <div className="flex items-center justify-between border-b pb-4">
          <Logo />
          <Link href="/cadastro" className="text-xs text-primary hover:underline">
            Voltar ao cadastro
          </Link>
        </div>
        <h1 className="text-2xl font-bold">Política de Privacidade e LGPD (Versão 2026.1)</h1>
        <p className="text-muted-foreground">Em conformidade com a Lei nº 13.709/2018 (LGPD)</p>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">1. Papéis no Tratamento de Dados</h2>
          <p>
            A empresa cliente (imobiliária, incorporadora ou correspondente) atua como <strong>Controladora</strong> dos dados pessoais
            de seus leads e compradores. O <strong>NT CRM</strong> atua como <strong>Operador</strong>, tratando os dados exclusivamente
            para execução das funcionalidades contratadas.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">2. Medidas Técnicas de Proteção</h2>
          <p>
            Adotamos isolamento estrito por empresa (<code>empresaId</code>), mascaramento de CPF em listagens, controle de acesso por
            perfil, trilha de auditoria (<code>Historico</code>), criptografia de senhas (bcrypt), autenticação em duas etapas (2FA TOTP)
            e URLs assinadas para documentos privados.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">3. Direitos dos Titulares</h2>
          <p>
            Solicitações de acesso, correção, portabilidade ou eliminação de dados pessoais podem ser atendidas diretamente pelo Gestor
            da empresa contratante ou pelo canal de privacidade da plataforma.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">4. Encarregado de Dados (DPO) e Conformidade NBR ISO/IEC 27701</h2>
          <p>
            Nosso programa de privacidade segue as diretrizes da <strong>ABNT NBR ISO/IEC 27701</strong> e da Lei nº 13.709/2018.
            O Gestor conta com <strong>Exportação Completa de Dados (.ZIP)</strong> em Configurações → Plano e cobrança e ação de{" "}
            <strong>Anonimização de Titular (LGPD Art. 18)</strong> na ficha de cada lead, preservando obrigações fiscais e contábeis.
          </p>
          <p>
            <strong>Canal do Encarregado (DPO):</strong>{" "}
            <a href="mailto:privacidade@ntlabs.dev.br" className="text-primary hover:underline">
              privacidade@ntlabs.dev.br
            </a>{" "}
            · Prazo de resposta: até 15 dias úteis conforme Art. 19 da LGPD.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">5. Suboperadores e Transferência Internacional de Dados</h2>
          <p>
            Para operar com segurança, disponibilidade e recursos inteligentes, o NT CRM utiliza os seguintes suboperadores
            técnicos, sujeitos a cláusulas de proteção de dados e criptografia em trânsito (TLS) e em repouso:
          </p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>
              <strong className="text-foreground">Supabase</strong> — banco de dados PostgreSQL gerenciado e armazenamento privado de documentos com URLs assinadas temporárias.
            </li>
            <li>
              <strong className="text-foreground">Vercel</strong> — hospedagem de aplicação, borda global (CDN) e proteção contra abuso.
            </li>
            <li>
              <strong className="text-foreground">Google (Gemini API)</strong> — processamento sob demanda de leitura OCR de documentos e assistente de análise de crédito quando acionado pela equipe.
            </li>
            <li>
              <strong className="text-foreground">Resend</strong> — envio de e-mails transacionais (recuperação de senha e avisos operacionais).
            </li>
          </ul>
          <p className="text-xs text-muted-foreground">
            Cookies analíticos e de marketing (Meta Pixel e Google Analytics 4) nos portais públicos das empresas só são carregados após consentimento explícito do visitante.
          </p>
        </section>
      </article>
    </div>
  );
}
