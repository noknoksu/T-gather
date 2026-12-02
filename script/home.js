/* T-GATHER HOME: Supabase 게시글 조회 및 연령대/카테고리 필터 */
import { db } from '../Connect_DB.js';

(() => {
  const tabs=[...document.querySelectorAll('.home-tab[data-filter]')];
  const list=document.getElementById('postList');
  const title=document.getElementById('listTitle');
  const empty=document.getElementById('postEmpty');
  const search=document.getElementById('homeSearchInput');
  if(!list||!tabs.length) return;
  window.db=window.db||db;
  const user=typeof getUser==='function'?getUser():null;
  const userId=String(user?.user_id??user?.id??'');
  let audience=null;
  let memberBirthDate=null;
  const calculateAge=birthStr=>{
    if(!birthStr)return null;
    const m=String(birthStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(!m)return null;
    const y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]);
    const b=new Date(y,mo-1,d);
    if(b.getFullYear()!==y||b.getMonth()!==mo-1||b.getDate()!==d)return null;
    const now=new Date();let age=now.getFullYear()-y;
    if(now.getMonth()<mo-1||(now.getMonth()===mo-1&&now.getDate()<d))age--;
    return age>=0?age:null;
  };
  let posts=[],activeFilter='all',searchText='';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  
  // 검색어와 일치하는 텍스트 강조
  const highlight=v=>{
    const raw=String(v??'');
    if(!searchText)return esc(raw);
    const safeNeedle=searchText.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const matcher=new RegExp(safeNeedle,'giu');
    let result='',lastIndex=0,match;
    while((match=matcher.exec(raw))!==null){
      result+=esc(raw.slice(lastIndex,match.index));
      result+=`<mark class="search-hit">${esc(match[0])}</mark>`;
      lastIndex=match.index+match[0].length;
      if(match[0].length===0)matcher.lastIndex++;
    }
    return result+esc(raw.slice(lastIndex));
  };

  const ago=v=>{
    if(!v)return '';
    let raw=String(v).trim();
    if(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(raw) && !/(Z|[+-]\d{2}:?\d{2})$/i.test(raw)){
      raw=raw.replace(' ','T')+'Z';
    }
    const d=new Date(raw);
    if(isNaN(d))return '';
    const m=Math.max(0,Math.floor((Date.now()-d.getTime())/60000));
    return m<1?'방금 전':m<60?`${m}분 전`:m<1440?`${Math.floor(m/60)}시간 전`:`${Math.floor(m/1440)}일 전`;
  };

  const category=p=>String(p.category||'').toLowerCase().includes('taxi')||String(p.category||'').includes('택시')?'taxi':'info';
  const mine=p=>userId && String(p.author_id??p.user_id??'')===userId;

  function render(){
    const visible=posts.filter(p=>{
      if(activeFilter==='taxi'&&category(p)!=='taxi')return false;
      if(activeFilter==='info'&&category(p)!=='info')return false;
      if(activeFilter==='mine'&&!mine(p))return false;
      const hay=`${p.title||''} ${p.content||''} ${p.origin_name||''} ${p.dest_name||''} ${p.author_nickname||''}`.toLowerCase();
      return !searchText||hay.includes(searchText.toLowerCase());
    });

    list.innerHTML = '';

    if(visible.length === 0) {
      if(empty){
        empty.hidden=false;
        empty.textContent=activeFilter==='mine'&&!userId?'로그인 정보를 확인할 수 없습니다.':'게시글이 없습니다.';
      }
    } else {
      if(empty) empty.hidden = true;
    }

    visible.forEach(p => {
      const taxi=category(p)==='taxi';
      const cap=Number(p.max_members??p.capacity??0), current=Number(p.current_members??1);
      const hasCap=taxi&&cap>0;
      const st=String(p.status||'').toUpperCase();
      const closed=st==='CLOSED'||(cap>0&&current>=cap);
      const talking=!closed&&st==='IN_TALK';
      const dt=p.depart_at?new Date(p.depart_at):null;
      const time=taxi?(p.depart_at&&dt&&!isNaN(dt)?`${dt.toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})} 출발`:'시간 미정'):'';
      const from=p.origin_name??p.departure??'',to=p.dest_name??p.destination??'';
      const route=taxi?`${highlight(from)} <span class="post-route-arrow" aria-label="에서">→</span> ${highlight(to)}`:'';
      const nickname=p.author_nickname||p.nickname||'회원';
      const created=ago(p.created_at??p.created??p.inserted_at);
      const likes=Number(p.like_count??p.likes_count??0),comments=Number(p.comment_count??p.comments_count??0);

      const article = document.createElement('article');
      article.className = `post-card ${hasCap?'':'no-badge'}`;
      article.dataset.category = taxi?'taxi':'info';
      article.style.cursor = 'pointer';

      article.innerHTML = `
        ${hasCap?`<span class="post-badge ${closed?'is-closed':talking?'is-talking':'is-open'}">${closed?'모집 완료':talking?'협의중':'모집중'}</span><div class="post-time">${esc(time)}</div>`:''}
        <h3 class="post-title">${highlight(p.title||'제목 없음')}</h3>
        ${taxi?`<div class="post-route-meta">${route}</div>${hasCap?`<div class="post-posting-info">모집 인원 ${cap}명</div>`:''}`:`<p class="post-desc">${highlight(p.content||'')}</p>`}
        <div class="post-foot">
          <span>${highlight(nickname)} · ${esc(created)}</span>
          <span class="post-stats">
            <span class="post-stat">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="${p.liked_by_me?'currentColor':'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${p.liked_by_me?' style="color:#8960D9"':''}><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 000-7.8z"/></svg>
              ${likes}
            </span>
            ${comments?`<span class="post-stat">${comments}</span>`:''}
          </span>
        </div>
      `;

      // 상세 페이지 이동 이벤트
      article.addEventListener('click', () => {
        const postId = p.post_id ?? p.id;
        if (postId !== undefined && postId !== null) {
          location.href = `detail.html?id=${postId}`;
        }
      });

      list.appendChild(article);
    });

    // [수정] 게시판 상단 타이틀 반영 로직 (성인 전용 게시글 / 미성년자 전용 게시글)
    if(title) {
      const boardLabel = audience === 'minor' ? '미성년자 전용 게시글' : audience === 'adult' ? '성인 전용 게시글' : '성인 전용 게시글';
      title.textContent = activeFilter === 'all' ? boardLabel : `${boardLabel} · ${{taxi:'택시',info:'정보공유',mine:'내 글'}[activeFilter]}`;
    }
  }

  function selectTab(f,update=true){
    if(!['all','taxi','info','mine'].includes(f)) f='all';
    activeFilter=f;
    tabs.forEach(t=>{
      const on=t.dataset.filter===f;
      t.classList.toggle('is-active',on);
      t.setAttribute('aria-pressed',String(on));
    });
    if(update){
      const u=new URL(location.href);
      f==='all'?u.searchParams.delete('tab'):u.searchParams.set('tab',f);
      history.replaceState(null,'',u);
    }
    render();
  }

  tabs.forEach(t=>t.addEventListener('click',()=>selectTab(t.dataset.filter)));
  if(search)search.addEventListener('input',()=>{searchText=search.value.trim();render();});

  let loading=false;
  async function load(){
    if(loading) return;
    loading=true;
    try {
    if(!userId){
      if(empty){empty.hidden=false;empty.textContent='로그인 정보를 확인할 수 없습니다. 다시 로그인해 주세요.';}
      return;
    }
    try{
      const {data:member,error:memberError}=await db.from('user_mst').select('birth_date').eq('user_id',userId).maybeSingle();
      if(memberError)throw memberError;
      memberBirthDate=member?.birth_date||null;
      const memberAge=calculateAge(memberBirthDate);
      
      if(memberAge===null)throw new Error('회원 생년월일(birth_date)을 확인할 수 없습니다.');
      audience=memberAge>=20?'adult':'minor';

      const {data,error}=await db.from('post_mst').select('*').eq('audience_group',audience).order('created_at',{ascending:false});
      if(error)throw error;
      posts=Array.isArray(data)?data:[];
      
      const ids=[...new Set(posts.map(p=>p.author_id).filter(v=>v!==null&&v!==undefined))];
      if(ids.length){
        const {data:authors,error:authorError}=await db.from('user_mst').select('user_id,nickname').in('user_id',ids);
        if(authorError) throw authorError;
        {
          const map=new Map((authors||[]).map(a=>[String(a.user_id),a.nickname]));
          posts=posts.filter(p=>map.has(String(p.author_id))).map(p=>({...p,author_nickname:map.get(String(p.author_id))||'회원'}));
        }
      }
      if(!ids.length) posts=[];
      // 좋아요 수 / 내가 눌렀는지 (실패해도 목록은 그대로 보여줌)
      try{
        const postIds=posts.map(p=>Number(p.post_id??p.id)).filter(Number.isFinite);
        if(postIds.length){
          const {data:likeRows,error:likeError}=await db.rpc('get_post_likes',{p_user_id:Number(userId),p_post_ids:postIds});
          if(likeError)throw likeError;
          const likeMap=new Map((likeRows||[]).map(r=>[String(r.out_post_id),r]));
          posts=posts.map(p=>{
            const r=likeMap.get(String(p.post_id??p.id));
            return r?{...p,like_count:Number(r.out_like_count||0),liked_by_me:!!r.out_liked}:p;
          });
        }
      }catch(likeErr){
        console.warn('좋아요 정보를 불러오지 못했어요:',likeErr);
      }
      render();
    }catch(e){
      console.error('게시글 조회 실패:',e);
      posts=[];
      render();
      if(empty){
        empty.hidden=false;
        empty.textContent=e?.message?.includes('birth_date')?'회원 생년월일을 확인할 수 없습니다.':'게시글을 불러오지 못했습니다. Supabase SQL 설정을 확인해 주세요.';
      }
    }
    } finally { loading=false; }
  }

  selectTab(new URLSearchParams(location.search).get('tab')||'all',false);
  load();
  setInterval(()=>{ if(!document.hidden) load(); },10000);
  // 상세 화면에서 좋아요를 누르고 '뒤로 가기'로 돌아오면 숫자를 새로 불러옴
  window.addEventListener('pageshow',e=>{ if(e.persisted) load(); });
})();