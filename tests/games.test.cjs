const test=require('node:test'),assert=require('node:assert/strict');
const {decks,pool,shuffle,tilt}=require('../games.js');
const catalog=require('../catalog.json');
test('real decks grow with difficulty and contain distinct answers',()=>{
  for(const cards of Object.values(decks(catalog.rides))){
    const [easy,medium,expert]=[0,1,2].map(level=>pool(cards,level,''));
    assert(easy.length>25&&medium.length>easy.length&&expert.length>medium.length);
    assert.equal(new Set(expert.map(c=>c.name)).size,expert.length);
    assert.deepEqual(new Set(shuffle(easy)),new Set(easy));
  }
});
test('country filtering precedes deduplication and closed rides stay out',()=>{
  const ride={name:'Maverick',country:'US',status:'Operating',parkId:'1',park:'Park A'};
  const d=decks([ride,{...ride,country:'CA',parkId:'2',park:'Park B'},{...ride,name:'Old',status:'Closed'}]);
  assert.equal(pool(d.rides,2,'').length,1);
  assert.equal(pool(d.rides,0,'CA')[0].hint,'Park B');
  assert.equal(pool(d.parks,2,'US').length,1);
});
test('tilt down scores correct and up passes with an upright reset between guesses',()=>{
  const input=tilt();
  assert.deepEqual([1,0,-.4,-.9,-1,1,0,.8].map(input),
    [undefined,undefined,undefined,'correct',undefined,undefined,undefined,'pass']);
});
