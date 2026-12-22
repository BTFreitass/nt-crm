import { ListaComissoes } from "@/components/comissoes/ListaComissoes";
import { SplitComissaoCard } from "@/components/comissoes/SplitComissaoCard";

export const metadata = { title: "Comissões" };

export default async function Page({ searchParams }: PageProps<"/gestor/comissoes">) {
  return (
    <div className="grid gap-6">
      <SplitComissaoCard />
      <ListaComissoes perfil="GESTOR" modo="lista" searchParams={await searchParams} />
    </div>
  );
}
