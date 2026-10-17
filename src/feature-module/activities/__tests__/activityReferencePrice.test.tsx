import React from 'react';
import {render} from '@testing-library/react';
import {ActivityDetailSEO} from '../ActivitySEO';
import {defaultOption,resolveOption} from '../activityPricing';
import {effectivePrice} from '../ActivityFilterModal';
jest.mock('react-helmet',()=>({Helmet:({children}:any)=><>{children}</>}));
const balloon:any={_id:'balloon',title:'Vol',city:'Marrakech',durationMinutes:60,images:[],pricingModel:'per_person',basePricePerPerson:106,fromPriceMinor:67600,fromPriceOptionId:'flight',options:[{_id:'ground',name:'Observation',isDefault:true},{_id:'flight',name:'Vol Standard'}]};
test('the reference flight is the initial offer while explicit observation selection stays possible',()=>{
 expect(defaultOption(balloon)?._id).toBe('flight');expect(resolveOption(balloon,'ground')?._id).toBe('ground');
 expect(effectivePrice(balloon)).toBe(676);
});
test('search-engine advertising uses the canonical 676 MAD reference price rather than legacy 106 MAD',()=>{
 const {container}=render(<ActivityDetailSEO activity={balloon}/>);
 const json=JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
 expect(json.offers.price).toBe('676');
});
