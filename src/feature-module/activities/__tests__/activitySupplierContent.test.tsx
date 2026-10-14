import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ActivitySupplierContent, BookingQuestions, ProviderTicketsPanel, PostBookingContacts } from '../ActivitySupplierContent';
import fr from '../../../translations/fr.json';
jest.mock('../../../core/context/LanguageContext', () => ({ useLanguage: () => ({ translations: require('../../../translations/fr.json') }) }));
jest.mock('../../../core/services/axiosInstance', () => ({ __esModule:true, default: { post: jest.fn() } }));
const activity: any = { itineraryDays:[{title:'Jour 1',stops:['Imlil'],overnight:'Refuge',meals:['Dîner']}],ticketDelivery:{required:true},waiverRequired:true,waiver:{documentUrl:'https://example.com/waiver.pdf'} };
test('shows itinerary and the selected formula inclusions', () => {
 render(<ActivitySupplierContent activity={activity} option={{includes:['Déjeuner'],excludes:['Quad'],serviceRoles:[{role:'Chauffeur',languages:['Français']}] } as any} />);
 expect(screen.getByText('Jour 1')).toBeInTheDocument();expect(screen.getByText('Déjeuner')).toBeInTheDocument();expect(screen.getByText('Quad')).toBeInTheDocument();expect(screen.getByText(fr.activities.supplier.separateTicket)).toBeInTheDocument();
});
test('booking questions collect structured answers and preserve required controls', () => {
 const change=jest.fn();render(<BookingQuestions option={{bookingQuestions:[{key:'flight',label:'Vol',required:true,type:'text'}]} as any} answers={{}} onChange={change} />);
 const input=screen.getByLabelText('Vol *');expect(input).toBeRequired();fireEvent.change(input,{target:{value:'AT400'}});expect(change).toHaveBeenCalledWith('flight','AT400');
});
test('Cardnd confirmation is explicitly separate from provider entrance tickets', () => {
 render(<ProviderTicketsPanel reservation={{activityDetails:{ticketDeliveryRequired:true},providerTickets:{status:'pending'}}} />);
 expect(screen.getByText(fr.activities.supplier.ticketPending)).toBeInTheDocument();expect(screen.queryByRole('link')).toBeNull();
});

test('paid-owner logistics show the provider role and contact number', () => {
 render(<PostBookingContacts reservation={{postBookingInfo:{contacts:[{role:'Pilote',phone:'+212600000000',instructions:'Appeler la veille'}]}}} />);
 expect(screen.getByText('Pilote')).toBeInTheDocument();expect(screen.getByRole('link',{name:'+212600000000'})).toHaveAttribute('href','tel:+212600000000');
});
