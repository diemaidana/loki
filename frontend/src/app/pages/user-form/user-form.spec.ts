import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserForm } from './user-form';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

describe('UserForm', () => {
    let component: UserForm;
    let fixture: ComponentFixture<UserForm>;
  
    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [UserForm],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([]),
        ],
      })
      .compileComponents();
  
      fixture = TestBed.createComponent(UserForm);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });
  
    it('should create', () => {
      expect(component).toBeTruthy();
    });
});
