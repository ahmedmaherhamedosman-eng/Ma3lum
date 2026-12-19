// Ensures Tahsili quiz finish screen reviews every answer:
// student answer, correct/incorrect, correct answer, and explanation.
// Older quiz HTML only showed the correct answer in the review list.
export function enhanceQuizFeedback(html: string): string {
  if (!html || html.includes("الشرح:</b>")) return html;
  return html
    .replace(
      "results.push({qi:order[cur], q:q.q, mine:q.o[i], right:q.o[q.a], ok:ok, l:q.l||0, ls:q.ls||'', c:q.c||''});",
      "results.push({qi:order[cur], q:q.q, mine:q.o[i], right:q.o[q.a], ok:ok, why:q.why||'', l:q.l||0, ls:q.ls||'', c:q.c||''});",
    )
    .replace(
      `'<div class="ans">الإجابة الصحيحة: '+r2.right+'</div>';`,
      `'<div class="ans">'+(r2.ok?'✅ إجابتك صحيحة: ':'❌ إجابتك: ')+r2.mine+'<br>الإجابة الصحيحة: '+r2.right+(r2.why?'<br><b>الشرح:</b> '+r2.why:'')+'</div>';`,
    );
}
