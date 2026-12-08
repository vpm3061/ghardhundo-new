// Publication is independent of the optional Orenzaa verification badge.
export function isPartnerShareable(property:{is_active?:boolean|null;status?:string|null;media_review_status?:string|null;publication_status?:string|null;review_status?:string|null}) {
 const hidden=new Set(['draft','inactive','unpublished','rejected','archived'])
 return property.is_active===true && ![property.status,property.media_review_status,property.publication_status,property.review_status].some(value=>hidden.has(value?.trim().toLowerCase()||''))
}
