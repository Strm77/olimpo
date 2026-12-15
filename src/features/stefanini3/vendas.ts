/** Contas de venda do Stefanini 3 (meta x vendido x previsão), a partir das oportunidades do CRM. */
import type { CrmStore } from "@/features/stefanini2/crm/store";
import { isOpenOpp, type Deal } from "@/features/stefanini2/crm/model";

/** oportunidades ganhas com encerramento no ano */
export const wonIn = (store: CrmStore, year: number) => store.deals.filter((d) => d.opp?.encerramento?.resultado === "ganha" && d.opp.encerramento.ano === year);
export const soldIn = (store: CrmStore, year: number) => wonIn(store, year).reduce((a, d) => a + (d.opp!.valor ?? 0), 0);
export const probOf = (store: CrmStore, d: Deal) => store.config.estagios.find((s) => s.id === d.opp?.estagio)?.prob ?? 50;
export const openOpps = (store: CrmStore) => store.deals.filter(isOpenOpp);
