// Run with node test.cjs. Load only the static data and pure planning code.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const html = readFileSync(__dirname + '/index.html','utf8')
const js = html.split('<script>')[1].split('</script>')[0]
const logic = js.slice(0,js.indexOf('const $=')) +
    js.slice(js.indexOf('const sites ='), js.indexOf('const esc='))
const {parse,resolveTrip,office,area,examples,countryList,provinces,processFor,sites,urls} =
    runInNewContext(logic+'\n;({parse,resolveTrip,office,area,examples,countryList,provinces,processFor,sites,urls})')
function party(text) {
    return Array.from(parse(text).people,p=>[p.city,p.home,p.role])
}
function targets(text) {
    const {trip,start}=parse(text)
    return Array.from(resolveTrip(trip,start).valid)
}
assert.deepEqual(party(examples[0]),[['北京','',1],['上海','',2],['广州','',4]])
assert.deepEqual(targets(examples[0]),['意大利','英国'])
assert.deepEqual(party(examples[1]),[['杭州','',0],['杭州','',0],['杭州','',3]])
assert.deepEqual(party('我们两人，我住上海户籍北京，朋友住深圳户籍四川，去韩国'),[['上海','北京',0],['深圳','四川',0]])
assert.deepEqual(party('我们一家三口从上海出发去美国，孩子6岁'),[['','',0],['','',0],['','',3]])
assert.deepEqual(party('四人，2人来自北京，1人来自上海，1人来自深圳，去日本').map(p=>p[0]),['北京','北京','上海','深圳'])
assert.deepEqual(party('我和爱人带一个孩子，住深圳，去美国').map(p=>p[2]),[0,0,3])
assert.deepEqual(party('我来自上海，但现在住在北京。想去日本'),[['北京','',0]])
assert.deepEqual(targets('巴黎3天，罗马6天，日本5天'),['意大利','日本'])
assert.deepEqual(targets('法国德国各3天，英国4天'),['英国'])
assert.deepEqual(targets('法国德国各3天，从德国入境'),['德国'])
assert.deepEqual(targets('法国和瑞士，没想好天数'),[])
assert.deepEqual(targets('法国2天，奥地利5天'),[])
assert.deepEqual(targets('法国91天'),[])
assert(parse('我还没办护照，去日本').passport)
assert(parse('去法国出差').outside)
assert(parse('美国护照，去法国').people[0].foreign)
assert.equal(area('日本','大连'),'大连')
assert.equal(area('韩国','大连'),'大连')
assert.equal(area('韩国','西宁'),'北京')
assert.equal(area('韩国','西安'),'西安')
assert.equal(area('日本','南昌'),'上海')
assert.equal(area('意大利','南昌'),'广州')
assert.equal(area('德国','南昌'),'北京')
assert.equal(area('西班牙','贵阳'),'成都')
assert(office('韩国',{city:'上海',home:''}).pending)
assert(office('韩国',{city:'上海',home:'湖南'}).pending)
assert(office('日本',{city:'杭州',home:'杭州'}).title.includes('上海'))
let count=0
for (const c of countryList) for(const city of ['',...provinces.keys()]){
    const p={city,home:city}
    const o=office(c,p)
    assert(o.title && !o.title.includes('undefined'))
    for(const [key] of o.refs)assert.match(sites[key]||urls[key]||key,/^https:\/\//)
    assert.equal(processFor(c,p,3).length,4)
    count++
}
console.log('Planner checks passed. Routing combinations:',count)

// Keep all the illustrated walkthroughs usable in the standalone HTML.
const library=js.split('// BEGIN FORM LIBRARY')[1].split('// END FORM LIBRARY')[0]
const {chapters,fieldSources,community}=runInNewContext(
    library+'\n;({chapters,fieldSources,community})',{sites,urls})
const source=key=>fieldSources[key]||sites[key]||urls[key]||key
assert.deepEqual(Object.keys(chapters).sort(),[...countryList,'中国护照'].sort())
let topics=0, fields=0, references=0
for(const [c,book] of Object.entries(chapters)){
    assert(book.portal && book.path && book.links.length && book.steps.length>=3,c)
    for(const [key,title] of book.links){
        assert(title)
        assert.equal(new URL(source(key)).protocol,'https:')
    }
    for(const s of book.steps){
        assert(s.head && s.caption && s.tip && s.rows.length>=3,c+' '+s.head)
        if(s.art)assert(s.art.length>1)
        if(s.original){
            assert.equal(new URL(source(s.original[0])).protocol,'https:')
            references++
        }
        for(const row of s.rows){
            assert.equal(row.length,3)
            assert(row.every(v=>v.trim()))
            assert.doesNotMatch(row.join(' '),/undefined|@B|@F|\+city\+|\+first\+|\+en\+/)
            fields++
        }
        topics++
    }
}
assert.match(chapters.法国.steps[4].original[0],/#page=8$/)
assert.equal(chapters.法国.steps[4].rows[1][1],'France')
assert.equal(chapters.法国.steps[4].rows[2][1],'Italy')
assert.match(chapters.德国.steps[1].rows.flat().join(' '),/Geburtsdatum/)
assert.match(chapters.加拿大.steps[2].rows.flat().join(' '),/UCI/)
assert.match(chapters.韩国.steps[4].rows.flat().join(' '),/美元/)
for(const [c,[key,title,description]] of Object.entries(community)){
    assert(chapters[c] && title && description)
    assert.equal(new URL(source(key)).hostname,'www.rednote.com')
}
console.log('Form guide checks passed.',{topics,fields,references})
