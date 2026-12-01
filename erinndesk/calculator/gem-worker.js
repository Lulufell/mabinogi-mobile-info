'use strict';
importScripts('./gem-core.js');
self.onmessage=event=>{try{const {groups,priorities,id}=event.data;const result=ErinnGem.buildSwapRecommendation(groups,priorities);self.postMessage({id,result})}catch(error){self.postMessage({id:event.data.id,error:error.message})}};
