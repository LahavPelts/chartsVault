// The seasons of the Strategy page. A new season is one new file in strategy/seasons and its year in this list.
export const SEASONS = [2016, 2017, 2018, 2019, 2020, 2022, 2023, 2024, 2025, 2026]
export const season = async (year) => (await import(`./seasons/${year}.js`)).default
