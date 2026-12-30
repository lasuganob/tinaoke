import assert from "node:assert/strict";

export async function testDistribution(db) {
  const bands = [[3,70,79], [7,80,84], [20,85,89], [35,90,94], [33,95,99], [2,100,100]];
  const { rows } = await db.query(`
    select n, app_private.draw_entertainment_score(n, 0) as low,
      app_private.draw_entertainment_score(n, 0.999999999) as high
    from generate_series(0,99) n order by n`);
  let index = 0;
  for (const [weight,low,high] of bands) {
    for (let i=0; i<weight; i++) {
      assert.deepEqual(rows[index], { n:index, low, high });
      index++;
    }
  }
  const samples = await db.query(`
    select score, count(*)::integer as total from (
      select app_private.draw_entertainment_score() as score from generate_series(1,100000)
    ) draws group by score`);
  assert.equal(samples.rowCount,31);
  const counts = bands.map(([weight,low,high]) => {
    const count = samples.rows.filter(r => r.score >= low && r.score <= high)
      .reduce((sum,r) => sum+r.total,0);
    const p = weight/100;
    assert.ok(Math.abs(count-100000*p) <= 5*Math.sqrt(100000*p*(1-p)));
    return count;
  });
  console.log("100 buckets and 100000 samples passed",counts);
}
