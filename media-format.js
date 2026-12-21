// Tiny, human-readable placeholders remain editable in the original plain-text editor.
// Only references accompanied by an authorized item are ever rendered as media.
export const mediaTypes = {
  'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif',
  'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov',
};
export const maxFiles=12;
export const fileLimit = type => (type.startsWith('video/')?50:20)*1024*1024;
export const isFileId = id => typeof id==='string' && /^[a-f0-9]{32}$/.test(id);
export const isMarker = label => typeof label==='string' && /^【(?:图片|视频)[1-9]\d{0,2}】$/.test(label);
export function withMedia(text,items,paragraphs,embed){
  if(!items?.length)return paragraphs(text);
  const lookup=new Map(items.map(item=>[item.label,item]));
  let cursor=0, result='';
  for(const match of text.matchAll(/【(?:图片|视频)[1-9]\d{0,2}】/g)){
    const item=lookup.get(match[0]);
    if(!item)continue;
    result+=paragraphs(text.slice(cursor,match.index))+embed(item);
    cursor=match.index+match[0].length;
  }
  return result+paragraphs(text.slice(cursor));
}
export const plainText = (text,items) => withMedia(text,items,x=>x,()=> ' ');
