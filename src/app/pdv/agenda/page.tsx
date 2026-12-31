import { Agenda } from "@/components/agenda/Agenda";

export const metadata = { title: "Agenda" };

export default async function Page({ searchParams }: PageProps<"/pdv/agenda">) {
  return <Agenda perfil="PDV" searchParams={await searchParams} />;
}
