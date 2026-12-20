/** Update non-interactive display markup without remounting unchanged artwork.
 * Interactive controls must be rebuilt separately so their closures stay fresh.
 */
export function syncDisplayChildren(current: Element, desired: Element): void {
 const key=(node:Node):string=>{
  if(node.nodeType!==Node.ELEMENT_NODE)return `#${node.nodeType}`;
  const element=node as Element;
  return `${element.namespaceURI}:${element.localName}:${element.getAttribute('data-art-source')??element.getAttribute('data-seat')??element.getAttribute('data-action')??element.getAttribute('data-resource')??element.getAttribute('data-player-id')??element.getAttribute('class')?.split(/\s+/)[0]??''}`;
 };
 const sync=(oldNode:Node,newNode:Node):void=>{
  if(oldNode.nodeType!==Node.ELEMENT_NODE){if(oldNode.nodeValue!==newNode.nodeValue)oldNode.nodeValue=newNode.nodeValue;return;}
  const oldElement=oldNode as Element,newElement=newNode as Element;
  // Artwork owns asynchronous load/error handlers that close over its wrapper.
  // Keep that entire wrapper and its runtime state together, or replace it whole.
  if(oldElement.hasAttribute('data-art-source')){
   if(!oldElement.firstElementChild?.isEqualNode(newElement.firstElementChild))oldElement.replaceWith(newElement);
   return;
  }
  for(const attribute of Array.from(oldElement.attributes))if(!newElement.hasAttributeNS(attribute.namespaceURI,attribute.localName))oldElement.removeAttributeNS(attribute.namespaceURI,attribute.localName);
  for(const attribute of Array.from(newElement.attributes))if(oldElement.getAttributeNS(attribute.namespaceURI,attribute.localName)!==attribute.value)oldElement.setAttributeNS(attribute.namespaceURI,attribute.name,attribute.value);
  syncDisplayChildren(oldElement,newElement);
 };
 const wanted=Array.from(desired.childNodes);
 for(let index=0;index<wanted.length;index++){
  const next=wanted[index],at=current.childNodes[index];
  let existing=at&&key(at)===key(next)?at:undefined;
  if(!existing)existing=Array.from(current.childNodes).slice(index+1).find(node=>key(node)===key(next));
  if(existing){if(existing!==at)current.insertBefore(existing,at??null);sync(existing,next);}
  else current.insertBefore(next,at??null);
 }
 while(current.childNodes.length>wanted.length)current.lastChild!.remove();
}
