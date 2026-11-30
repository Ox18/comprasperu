import type { Gate, Sql } from "../../../../shared/db/client";
import type { CatalogRepository, CategoryOut, StoreOut } from "../catalog.repository";

export class CatalogRepositoryImpl implements CatalogRepository {
  constructor(private readonly sql: Sql, private readonly gate: Gate) {}

  stores(): Promise<StoreOut[]> {
    return this.gate(() => this.sql<StoreOut[]>`select slug, name, coalesce(host, '') as host, card_name from sch_core.t_stores
                                 where active order by name`);
  }

  /** Solo categorías con productos. */
  categories(): Promise<CategoryOut[]> {
    return this.gate(() => this.sql<CategoryOut[]>`
      select c.slug, c.name, coalesce(c.family, '') as family from sch_core.t_categories c
       where exists (select 1 from sch_core.t_products p where p.category_slug = c.slug) order by c.name`);
  }
}
