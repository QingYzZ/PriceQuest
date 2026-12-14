// Isolated test double for the three database operations used by the router.
module.exports = function fakeModel() {
  const rows = new Map();
  const key = where => where.owner + ':' + where.gameId;
  return {
    find({ owner }) {
      return {
        select() { return this; },
        sort() { return this; },
        lean() {
          return [...rows.values()].filter(row => row.owner === owner)
            .map(({ owner, ...entry }) => entry).reverse();
        }
      };
    },
    updateOne(where, update) { rows.set(key(where), { ...where, ...update.$set }); },
    deleteOne(where) { rows.delete(key(where)); }
  };
};
