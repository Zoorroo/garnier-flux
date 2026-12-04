import { TopBar } from "../../../components/top-bar";
import { requireUser } from "../../../lib/auth/current-user";
import { getRepository } from "../../../lib/data/repository";
import { formatEuro } from "../../../lib/domain/money";

export const instant = false;

export default async function CataloguePage() {
  const user = await requireUser();
  const items = await getRepository().listCatalog();
  return (
    <>
      <TopBar userName={user.firstName} title={<h1 className="text-2xl font-semibold">Catalogue</h1>} aside={<p className="text-sm text-muted">Prix HT, TVA 10 % particulier · 20 % pro</p>} />
      <div className="px-4 py-6 md:px-7">
        <table className="w-full overflow-hidden rounded-[14px] border border-line bg-white text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Article</th>
              <th className="px-4 py-3 font-medium">Prix HT</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-line">
                <td className="px-4 py-3 font-mono text-xs">{item.code}</td>
                <td className="px-4 py-3">{item.label}</td>
                <td className="px-4 py-3">{formatEuro(item.unitPriceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
