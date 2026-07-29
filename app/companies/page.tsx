import { countCompanies, findCompanies, listCities, RESULT_LIMIT } from '../../src/lib/companies';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ search?: string; city?: string }>;
}

/**
 * Server Component: reads straight from Postgres on the server.
 * No API route, no client-side fetch, no credentials in the bundle.
 */
export default async function CompaniesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = { search: params.search ?? '', city: params.city ?? '' };

  const [companies, total, cities] = await Promise.all([
    findCompanies(filters),
    countCompanies(filters),
    listCities(),
  ]);

  return (
    <main>
      <h1>Компании</h1>
      <p className="subtitle">Данные из PostgreSQL, выгрузка внутреннего API.</p>

      <form className="filters" method="get">
        <div className="field">
          <label htmlFor="search">Поиск по названию</label>
          <input
            id="search"
            name="search"
            type="search"
            placeholder="например, Прайм"
            defaultValue={filters.search}
          />
        </div>

        <div className="field">
          <label htmlFor="city">Город</label>
          <select id="city" name="city" defaultValue={filters.city}>
            <option value="">Все города</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        <button type="submit">Найти</button>
        {(filters.search || filters.city) && (
          <a className="reset" href="/companies">
            Сбросить
          </a>
        )}
      </form>

      <p className="count">
        Найдено: {total}
        {total > RESULT_LIMIT ? `, показаны первые ${RESULT_LIMIT}` : ''}
      </p>

      <div className="table-wrap">
        {companies.length === 0 ? (
          <p className="empty">Ничего не найдено. Попробуйте изменить фильтры.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Название</th>
                <th>Категория</th>
                <th>Город</th>
                <th>Адрес</th>
                <th className="num">Рейтинг</th>
                <th className="num">Отзывы</th>
                <th>Сайт</th>
                <th>Телефон</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => (
                <tr key={company.id}>
                  <td>{company.name}</td>
                  <td>{company.category ?? '—'}</td>
                  <td>{company.city ?? '—'}</td>
                  <td>{company.address ?? '—'}</td>
                  <td className="num">{company.rating ?? '—'}</td>
                  <td className="num">{company.reviews_count}</td>
                  <td>
                    {company.site ? (
                      <a href={company.site} target="_blank" rel="noreferrer">
                        {company.site.replace(/^https?:\/\//, '')}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>{company.phone ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
