import { Agenda } from "@/components/agenda/Agenda";

export const metadata = { title: "Agenda" };

export default async function Page({ searchParams }: PageProps<"/correspondente/agenda">) {
  return <Agenda perfil="CORRESPONDENTE" searchParams={await searchParams} />;
}
