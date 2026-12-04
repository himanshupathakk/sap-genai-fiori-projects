using { claimflow as db } from '../db/schema';

@requires: ['Employee', 'Reviewer']
@path: 'claims'
service ClaimService {
  entity Claims     as projection on db.Claims;
  entity ClaimItems as projection on db.ClaimItems;

  type UserInfo { id : String; employee : Boolean; reviewer : Boolean; }
  function me() returns UserInfo;

  // Draft -> Submitted (owner only)
  action submitClaim(ID : UUID) returns Claims;
  // Submitted -> Approved / Rejected (Reviewer only, never for own claims)
  action decideClaim(ID : UUID, decision : String, reason : String) returns Claims;
}
