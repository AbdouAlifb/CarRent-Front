import React from 'react';
import {render,fireEvent,screen,waitFor} from '@testing-library/react';
import ActivityEligibilityRequest from '../ActivityEligibilityRequest';
import axiosAuth from '../../../core/services/axiosInstance';
import fr from '../../../translations/fr.json';
jest.mock('../../../core/services/axiosInstance',()=>({post:jest.fn(),get:jest.fn()}));
jest.mock('../../../core/context/LanguageContext',()=>({useLanguage:()=>({translations:require('../../../translations/fr.json')})}));
test('free admission remains blocked until staff verification and resets with the party',async()=>{
 const change=jest.fn();(axiosAuth.post as jest.Mock).mockResolvedValue({data:{_id:'grant',status:'pending'}});(axiosAuth.get as jest.Mock).mockResolvedValue({data:{_id:'grant',status:'approved',reviewNote:'Carte vérifiée'}});
 const props={activityId:'a',option:{_id:'o',eligibilityPolicy:{enabled:true,instructions:'Carte à vérifier'}},date:'2099-01-01',participantCount:{adults:2,children:0,infants:0},onChange:change,authenticated:true,onLogin:jest.fn()};
 const {container,rerender}=render(<ActivityEligibilityRequest {...props}/>);
 fireEvent.click(container.querySelector('input[type="checkbox"]')!);fireEvent.change(container.querySelector('input[type="number"]')!,{target:{value:'1'}});fireEvent.change(container.querySelector('textarea')!,{target:{value:'Carte transmise au prestataire'}});
 fireEvent.click(screen.getByText(fr.activities.eligibility.request));await screen.findByText(fr.activities.eligibility.pending);expect(change).toHaveBeenLastCalledWith({requested:true,grantId:null});
 fireEvent.click(screen.getByText(fr.activities.eligibility.refresh));await screen.findByText(fr.activities.eligibility.approved);expect(change).toHaveBeenLastCalledWith({requested:true,grantId:'grant'});
 rerender(<ActivityEligibilityRequest {...props} participantCount={{adults:3,children:0,infants:0}}/>);await waitFor(()=>expect(change).toHaveBeenLastCalledWith({requested:false,grantId:null}));
});
